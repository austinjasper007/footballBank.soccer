import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/oauth";
import {
  createFirebaseDownloadUrl,
  getAdminStorageBucket,
} from "@/lib/firebaseAdminStorage";
import {
  MAX_VIDEO_UPLOAD_BYTES,
  validateUploadPath,
} from "@/lib/secureUpload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const jsonError = (message, status) => NextResponse.json({ error: message }, { status });
const videoFormats = {
  ".3gp": ["video/3gpp"],
  ".avi": ["video/x-msvideo", "video/avi"],
  ".flv": ["video/x-flv"],
  ".m4v": ["video/x-m4v", "video/mp4"],
  ".mkv": ["video/x-matroska", "video/mkv"],
  ".mov": ["video/quicktime"],
  ".mp4": ["video/mp4"],
  ".mpeg": ["video/mpeg"],
  ".mpg": ["video/mpeg"],
  ".ogv": ["video/ogg"],
  ".ts": ["video/mp2t"],
  ".webm": ["video/webm"],
  ".wmv": ["video/x-ms-wmv"],
};

export async function POST(request) {
  const user = await getAuthUser();
  if (!user) return jsonError("Authentication required.", 401);

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > 16 * 1024) {
    return jsonError("The video upload details are too large.", 413);
  }

  let input;
  try {
    input = await request.json();
  } catch {
    return jsonError("The video upload request is invalid.", 400);
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return jsonError("The video upload request is invalid.", 400);
  }

  const { storagePath, fileName, fileSize, mimeType } = input;
  if (
    typeof storagePath !== "string" ||
    typeof fileName !== "string" ||
    !Number.isSafeInteger(fileSize) ||
    fileSize < 1 ||
    fileSize > MAX_VIDEO_UPLOAD_BYTES ||
    typeof mimeType !== "string"
  ) {
    return jsonError("The video upload details are invalid or exceed the 20 GB limit.", 400);
  }

  try {
    validateUploadPath(storagePath, "video", user);
  } catch (error) {
    const status = error.message.includes("not allowed") ? 403 : 400;
    return jsonError(error.message, status);
  }

  const extension = fileName.toLowerCase().match(/\.[a-z0-9]+$/)?.[0];
  const finalSegment = storagePath.split("/").at(-1).toLowerCase();
  const pathContainsFileName =
    finalSegment === fileName.toLowerCase() ||
    finalSegment.endsWith(`-${fileName.toLowerCase()}`);
  if (
    !extension ||
    !fileName.trim() ||
    fileName.length > 255 ||
    /[\\/\u0000-\u001f\u007f]/.test(fileName) ||
    !pathContainsFileName ||
    !videoFormats[extension]?.includes(mimeType)
  ) {
    return jsonError("The video extension and content type must match.", 400);
  }

  try {
    const token = randomUUID();
    const [uploadUrl] = await getAdminStorageBucket()
      .file(storagePath)
      .createResumableUpload({
        origin: request.headers.get("origin") || undefined,
        preconditionOpts: { ifGenerationMatch: 0 },
        metadata: {
          contentLength: fileSize,
          contentType: mimeType,
          metadata: { firebaseStorageDownloadTokens: token },
        },
      });

    return NextResponse.json(
      {
        uploadUrl,
        downloadUrl: createFirebaseDownloadUrl(storagePath, token),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Could not create secure video upload session:", error);
    return jsonError("The video upload could not be started.", 503);
  }
}
