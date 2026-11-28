import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/oauth";
import {
  createFirebaseDownloadUrl,
  getAdminStorageBucket,
} from "@/lib/firebaseAdminStorage";
import {
  MAX_DOCUMENT_UPLOAD_BYTES,
  MAX_IMAGE_UPLOAD_BYTES,
  scanBufferWithClamAV,
  validateAndSanitizeUpload,
  validateUploadPath,
} from "@/lib/secureUpload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const jsonError = (message, status) => NextResponse.json({ error: message }, { status });
const MAX_FORM_OVERHEAD_BYTES = 1024 * 1024;

export async function POST(request) {
  const user = await getAuthUser();
  if (!user) return jsonError("Authentication required.", 401);

  const contentLength = Number(request.headers.get("content-length"));
  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_DOCUMENT_UPLOAD_BYTES + MAX_FORM_OVERHEAD_BYTES
  ) {
    return jsonError("The uploaded file exceeds the permitted size.", 413);
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError("The upload request is invalid.", 400);
  }

  const file = formData.get("file");
  const storagePath = formData.get("storagePath");
  const kind = formData.get("kind");
  if (
    !file ||
    typeof file.arrayBuffer !== "function" ||
    typeof storagePath !== "string" ||
    !["image", "document"].includes(kind)
  ) {
    return jsonError("A file, destination, and supported upload type are required.", 400);
  }

  try {
    validateUploadPath(storagePath, kind, user);
  } catch (error) {
    const status = error.message.includes("not allowed") ? 403 : 400;
    return jsonError(error.message, status);
  }

  const maximumBytes = kind === "image" ? MAX_IMAGE_UPLOAD_BYTES : MAX_DOCUMENT_UPLOAD_BYTES;
  if (!file.size || file.size > maximumBytes) {
    return jsonError(
      kind === "image" ? "Images must be between 1 byte and 10 MB." : "Documents must be between 1 byte and 25 MB.",
      413,
    );
  }

  try {
    const originalBuffer = Buffer.from(await file.arrayBuffer());
    const validated = await validateAndSanitizeUpload({
      buffer: originalBuffer,
      fileName: file.name,
      declaredMimeType: file.type,
      kind,
      storagePath,
    });
    await scanBufferWithClamAV(originalBuffer);

    const token = randomUUID();
    const fileMetadata = {
      contentType: validated.mimeType,
      metadata: validated.privateFile
        ? {}
        : { firebaseStorageDownloadTokens: token },
    };
    await getAdminStorageBucket().file(storagePath).save(validated.buffer, {
      resumable: false,
      preconditionOpts: { ifGenerationMatch: 0 },
      metadata: fileMetadata,
    });

    return NextResponse.json(
      {
        storagePath,
        downloadUrl: validated.privateFile
          ? null
          : createFirebaseDownloadUrl(storagePath, token),
        mimeType: validated.mimeType,
        fileSize: validated.buffer.length,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error.code === 412) return jsonError("A file already exists at this destination.", 409);
    if (error.message === "ClamAV detected malware.") {
      return jsonError("The file was rejected by the malware scanner.", 400);
    }
    if (
      error.message?.includes("ClamAV") ||
      error.message?.includes("scanner") ||
      error.message?.includes("timed out")
    ) {
      console.error("Secure upload was rejected because ClamAV did not complete:", error);
      return jsonError("File scanning is temporarily unavailable. Please try again later.", 503);
    }
    if (
      error.message?.includes("no larger") ||
      error.message?.includes("supported") ||
      error.message?.includes("match") ||
      error.message?.includes("empty") ||
      error.message?.includes("format") ||
      error.message?.includes("decoded") ||
      error.message?.includes("file name")
    ) {
      return jsonError(error.message, 400);
    }
    console.error("Secure file upload failed:", error);
    return jsonError("The secure upload could not be completed.", 500);
  }
}
