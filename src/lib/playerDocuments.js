import { MAX_PLAYER_DOCUMENT_BYTES } from "@/lib/playerDocumentRules";
import { downloadStorageObject } from "@/lib/firebaseAdminStorage";

export { MAX_PLAYER_ARCHIVE_BYTES, MAX_PLAYER_DOCUMENTS_PER_ARCHIVE } from "@/lib/playerDocumentRules";

export function normalizeDocumentFileName(value) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.trim().length > 255 ||
    /[\\/\u0000-\u001f\u007f]/.test(value)
  ) {
    throw new Error("Choose a valid file name of 1 to 255 characters.");
  }
  return value.trim();
}

export function documentStoragePrefix(playerId) {
  return `players/${playerId}/documents/`;
}

export function downloadDisposition(fileName) {
  const fallback = fileName
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/["\\]/g, "_");
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export async function fetchFirebaseDocument(storagePath, expectedSize) {
  const bytes = await downloadStorageObject(storagePath, MAX_PLAYER_DOCUMENT_BYTES);
  if (expectedSize && bytes.length !== expectedSize) {
    throw new Error("The stored document is incomplete or exceeds the permitted file size.");
  }
  return bytes;
}
