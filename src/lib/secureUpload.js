import { Socket } from "node:net";
import { fileTypeFromBuffer } from "file-type";
import sharp from "sharp";

export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_DOCUMENT_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_VIDEO_UPLOAD_BYTES = 20_000_000_000;
const VIDEO_CHUNK_BYTES = 8 * 1024 * 1024;

const imageTypes = {
  ".jpg": { mime: "image/jpeg", format: "jpeg" },
  ".jpeg": { mime: "image/jpeg", format: "jpeg" },
  ".png": { mime: "image/png", format: "png" },
  ".webp": { mime: "image/webp", format: "webp" },
};

const documentMimeTypes = {
  ".csv": ["text/csv", "text/plain", "application/vnd.ms-excel"],
  ".doc": ["application/msword", "application/octet-stream"],
  ".docx": ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/zip", "application/msword", "application/octet-stream"],
  ".pdf": ["application/pdf", "application/octet-stream"],
  ".ppt": ["application/vnd.ms-powerpoint", "application/octet-stream"],
  ".pptx": ["application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/zip", "application/vnd.ms-powerpoint", "application/octet-stream"],
  ".rar": ["application/x-rar-compressed", "application/vnd.rar", "application/octet-stream"],
  ".rtf": ["application/rtf", "text/rtf", "text/plain", "application/octet-stream"],
  ".txt": ["text/plain", "application/octet-stream"],
  ".xls": ["application/vnd.ms-excel", "application/octet-stream"],
  ".xlsx": ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/zip", "application/vnd.ms-excel", "application/octet-stream"],
  ".7z": ["application/x-7z-compressed", "application/octet-stream"],
  ".zip": ["application/zip", "application/x-zip-compressed", "application/octet-stream"],
};

const documentCanonicalMimeTypes = {
  ".csv": "text/csv",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".pdf": "application/pdf",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".rar": "application/x-rar-compressed",
  ".rtf": "application/rtf",
  ".txt": "text/plain",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".7z": "application/x-7z-compressed",
  ".zip": "application/zip",
};

const videoExtensions = /\.(3gp|avi|flv|m4v|mkv|mov|mp4|mpeg|mpg|ogv|ts|webm|wmv)$/i;

function fileExtension(fileName) {
  const match = fileName.toLowerCase().match(/\.[a-z0-9]+$/);
  return match?.[0] || "";
}

function getZipEntryNames(buffer) {
  const minimumOffset = Math.max(0, buffer.length - 65557);
  let endOffset = -1;
  for (let offset = buffer.length - 22; offset >= minimumOffset; offset -= 1) {
    if (buffer.readUInt32LE(offset) === 0x06054b50) {
      endOffset = offset;
      break;
    }
  }
  if (endOffset < 0) return [];

  const entryCount = buffer.readUInt16LE(endOffset + 10);
  let offset = buffer.readUInt32LE(endOffset + 16);
  const names = [];
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) return [];
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const end = offset + 46 + nameLength;
    if (end > buffer.length) return [];
    names.push(buffer.toString("utf8", offset + 46, end));
    offset = end + extraLength + commentLength;
  }
  return names;
}

function isValidTextDocument(buffer) {
  if (buffer.includes(0)) return false;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    return !/[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text);
  } catch {
    return false;
  }
}

function validateOfficeArchive(extension, buffer, detected) {
  if (!detected || detected.mime !== documentCanonicalMimeTypes[extension]) return false;
  const names = getZipEntryNames(buffer);
  if (!names.includes("[Content_Types].xml")) return false;
  if (extension === ".docx") return names.includes("word/document.xml");
  if (extension === ".xlsx") return names.includes("xl/workbook.xml");
  if (extension === ".pptx") return names.includes("ppt/presentation.xml");
  return false;
}

export async function validateAndSanitizeUpload({
  buffer,
  fileName,
  declaredMimeType,
  kind,
  storagePath,
}) {
  if (
    typeof fileName !== "string" ||
    !fileName.trim() ||
    fileName.length > 255 ||
    /[\\/\u0000-\u001f\u007f]/.test(fileName)
  ) {
    throw new Error("The file name is invalid.");
  }
  if (!Buffer.isBuffer(buffer) || !buffer.length) {
    throw new Error("The uploaded file is empty.");
  }

  const extension = fileExtension(fileName);
  if (kind === "image") {
    if (buffer.length > MAX_IMAGE_UPLOAD_BYTES) {
      throw new Error("Images must be no larger than 10 MB.");
    }
    const expected = imageTypes[extension];
    if (!expected) throw new Error("Only JPEG, PNG, and WebP images are accepted.");
    const detected = await fileTypeFromBuffer(buffer);
    if (detected?.mime !== expected.mime) {
      throw new Error("The file contents do not match the selected image format.");
    }
    if (declaredMimeType && declaredMimeType !== expected.mime) {
      throw new Error("The image content type does not match the file format.");
    }

    let sanitized;
    try {
      sanitized = await sharp(buffer, { failOn: "error", limitInputPixels: 40_000_000 })
        .rotate()
        .toFormat(expected.format)
        .toBuffer();
    } catch {
      throw new Error("The image could not be decoded safely.");
    }
    return {
      buffer: sanitized,
      mimeType: expected.mime,
      privateFile: /^players\/[^/]+\/documents\//.test(storagePath || ""),
    };
  }

  if (kind !== "document") throw new Error("Unsupported upload type.");
  if (buffer.length > MAX_DOCUMENT_UPLOAD_BYTES) {
    throw new Error("Documents must be no larger than 25 MB.");
  }
  const acceptedMimes = documentMimeTypes[extension];
  if (!acceptedMimes) throw new Error("This document format is not supported.");
  if (declaredMimeType && !acceptedMimes.includes(declaredMimeType)) {
    throw new Error("The document content type does not match the file format.");
  }

  const detected = await fileTypeFromBuffer(buffer);
  const isPdf = extension === ".pdf" && buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  const isLegacyOffice =
    [".doc", ".xls", ".ppt"].includes(extension) &&
    buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  const isOpenXml = validateOfficeArchive(extension, buffer, detected);
  const isRtf = extension === ".rtf" && buffer.subarray(0, 5).toString("ascii") === "{\\rtf";
  const isText = [".csv", ".txt"].includes(extension) && isValidTextDocument(buffer);
  const isZip = extension === ".zip" && detected?.mime === "application/zip";
  const isRar = extension === ".rar" && detected?.mime === "application/x-rar-compressed";
  const is7z = extension === ".7z" && detected?.mime === "application/x-7z-compressed";

  if (!isPdf && !isLegacyOffice && !isOpenXml && !isRtf && !isText && !isZip && !isRar && !is7z) {
    throw new Error("The file contents do not match a supported document format.");
  }

  return {
    buffer,
    mimeType: documentCanonicalMimeTypes[extension],
    privateFile: /^players\/[^/]+\/documents\//.test(storagePath || ""),
  };
}

export function validateUploadPath(storagePath, kind, user) {
  if (
    typeof storagePath !== "string" ||
    storagePath.length > 1024 ||
    storagePath.startsWith("/") ||
    storagePath.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(storagePath)
  ) {
    throw new Error("The upload destination is invalid.");
  }

  const parts = storagePath.split("/");
  if (parts.some((part) => !part || part === "." || part === ".." || part.length > 255)) {
    throw new Error("The upload destination is invalid.");
  }

  const isAdmin = user.role === "admin";
  const ownPlayerPath =
    parts[0] === "players" &&
    parts[1]?.toLowerCase() === user.email?.trim().toLowerCase() &&
    ["headshot", "images", "videoPrimary", "videoAdditional"].includes(parts[2]);
  if (!isAdmin && !ownPlayerPath) {
    throw new Error("You are not allowed to upload to this destination.");
  }

  const playerPath = parts[0] === "players" && parts.length >= 4;
  const validPlayerFolder =
    playerPath &&
    ["headshot", "images", "videoPrimary", "videoAdditional", "media-portal", "documents"].includes(parts[2]);
  const validAdminRoot =
    isAdmin &&
    ["posts", "agent_profile_photo", "media", "homepage-hero", "product_images"].includes(parts[0]);
  if (!validPlayerFolder && !validAdminRoot) {
    throw new Error("The upload destination is not supported.");
  }

  if (kind === "video") {
    if (!["videoPrimary", "videoAdditional"].includes(parts[2]) || !videoExtensions.test(parts[parts.length - 1])) {
      throw new Error("Only supported player video destinations are accepted.");
    }
    return;
  }

  if (["videoPrimary", "videoAdditional"].includes(parts[2])) {
    throw new Error("Use the video upload flow for player videos.");
  }
  if (kind === "document") {
    if (parts[0] === "players" && parts[2] !== "documents" && parts[2] !== "media-portal") {
      throw new Error("Documents are not allowed in this player folder.");
    }
    if (parts[0] !== "players" && parts[0] !== "media") {
      throw new Error("Documents are not allowed in this folder.");
    }
  }
}

export function scanBufferWithClamAV(
  buffer,
  { host = process.env.CLAMAV_HOST || "127.0.0.1", port = Number(process.env.CLAMAV_PORT || 3310), timeoutMs = 30_000 } = {},
) {
  return new Promise((resolve, reject) => {
    const socket = new Socket();
    let response = Buffer.alloc(0);
    let settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      if (error) reject(error);
      else resolve();
    };

    const timer = setTimeout(() => finish(new Error("ClamAV scan timed out.")), timeoutMs);
    socket.setTimeout(timeoutMs);
    socket.on("timeout", () => finish(new Error("ClamAV scan timed out.")));
    socket.on("error", (error) => finish(new Error(`ClamAV is unavailable: ${error.message}`)));
    socket.on("data", (chunk) => {
      response = Buffer.concat([response, chunk]);
      if (!response.includes(0) && !response.includes(10)) return;
      const result = response.toString("utf8").replace(/[\0\r\n]+$/, "");
      if (/\bOK$/.test(result)) finish();
      else if (/\bFOUND$/.test(result)) finish(new Error("ClamAV detected malware."));
      else finish(new Error("ClamAV returned an unrecognized scan result."));
    });

    socket.connect(port, host, () => {
      socket.write(Buffer.from("zINSTREAM\0"));
      const scanChunkBytes = 64 * 1024;
      for (let offset = 0; offset < buffer.length; offset += scanChunkBytes) {
        const chunk = buffer.subarray(offset, Math.min(offset + scanChunkBytes, buffer.length));
        const length = Buffer.alloc(4);
        length.writeUInt32BE(chunk.length);
        socket.write(length);
        socket.write(chunk);
      }
      socket.write(Buffer.alloc(4));
    });
  });
}
