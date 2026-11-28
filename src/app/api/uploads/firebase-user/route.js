import { randomUUID } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { NextResponse } from "next/server";
import {
  createFirebaseDownloadUrl,
  getAdminStorageBucket,
  getFirebaseAdminApp,
} from "@/lib/firebaseAdminStorage";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  scanBufferWithClamAV,
  validateAndSanitizeUpload,
} from "@/lib/secureUpload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const jsonError = (message, status) => NextResponse.json({ error: message }, { status });

export async function POST(request) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return jsonError("Firebase authentication is required.", 401);

  let firebaseUser;
  try {
    firebaseUser = await getAuth(getFirebaseAdminApp()).verifyIdToken(token);
  } catch {
    return jsonError("Firebase authentication is invalid or expired.", 401);
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_UPLOAD_BYTES + 1024 * 1024) {
    return jsonError("Images must be no larger than 10 MB.", 413);
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError("The upload request is invalid.", 400);
  }
  const file = formData.get("file");
  if (!file || typeof file.arrayBuffer !== "function") {
    return jsonError("A profile image is required.", 400);
  }
  if (
    typeof file.name !== "string" ||
    !file.name.trim() ||
    file.name.length > 180 ||
    /[\\/\u0000-\u001f\u007f]/.test(file.name)
  ) {
    return jsonError("The image file name is invalid.", 400);
  }
  if (!file.size || file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return jsonError("Images must be between 1 byte and 10 MB.", 413);
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const validated = await validateAndSanitizeUpload({
      buffer,
      fileName: file.name,
      declaredMimeType: file.type,
      kind: "image",
    });
    await scanBufferWithClamAV(buffer);

    const storagePath = `user_uploads/${firebaseUser.uid}/${Date.now()}-${randomUUID()}-${file.name}`;
    const tokenValue = randomUUID();
    await getAdminStorageBucket().file(storagePath).save(validated.buffer, {
      resumable: false,
      preconditionOpts: { ifGenerationMatch: 0 },
      metadata: {
        contentType: validated.mimeType,
        metadata: { firebaseStorageDownloadTokens: tokenValue },
      },
    });

    return NextResponse.json({
      downloadUrl: createFirebaseDownloadUrl(storagePath, tokenValue),
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error.message === "ClamAV detected malware.") {
      return jsonError("The file was rejected by the malware scanner.", 400);
    }
    if (error.message?.includes("ClamAV") || error.message?.includes("timed out")) {
      console.error("Firebase user upload blocked because ClamAV did not complete:", error);
      return jsonError("File scanning is temporarily unavailable. Please try again later.", 503);
    }
    if (
      error.message?.includes("supported") ||
      error.message?.includes("match") ||
      error.message?.includes("decoded")
    ) {
      return jsonError(error.message, 400);
    }
    console.error("Firebase user profile image upload failed:", error);
    return jsonError("The profile image could not be uploaded securely.", 500);
  }
}
