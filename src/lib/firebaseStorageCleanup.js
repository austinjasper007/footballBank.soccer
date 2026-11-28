export async function deleteFirebaseStorageFile(downloadUrl) {
  if (!downloadUrl) return;
  const response = await fetch("/api/admin/storage", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ downloadUrl }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "The stored file could not be deleted.");
}

export async function deleteFirebaseStoragePath(storagePath) {
  const response = await fetch("/api/admin/storage", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storagePath }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "The stored file could not be deleted.");
}