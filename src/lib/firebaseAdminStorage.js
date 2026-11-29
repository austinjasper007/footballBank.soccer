import "server-only";
import { randomUUID } from "node:crypto";
import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getStorage } from "firebase-admin/storage";

function getBucketName() {
  const bucketName =
    process.env.FIREBASE_STORAGE_BUCKET ||
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

  if (!bucketName) {
    throw new Error("FIREBASE_STORAGE_BUCKET is required for server-side storage.");
  }

  return bucketName;
}

export function getFirebaseAdminApp() {
  const bucketName = getBucketName();
  return (
    getApps()[0] ||
    initializeApp({
      credential: applicationDefault(),
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: bucketName,
    })
  );
}

export function getAdminStorageBucket() {
  return getStorage(getFirebaseAdminApp()).bucket(getBucketName());
}

export function createFirebaseDownloadUrl(storagePath, token = randomUUID()) {
  const bucketName = getBucketName();
  return `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(storagePath)}?alt=media&token=${token}`;
}

export function getStoragePathFromDownloadUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("A valid Firebase Storage URL is required.");
  }

  const bucketName = getBucketName();
  const prefix = `/v0/b/${bucketName}/o/`;
  if (
    url.protocol !== "https:" ||
    url.hostname !== "firebasestorage.googleapis.com" ||
    url.username ||
    url.password ||
    url.hash ||
    !url.pathname.startsWith(prefix)
  ) {
    throw new Error("The file is not stored in the configured Firebase bucket.");
  }

  let storagePath;
  try {
    storagePath = decodeURIComponent(url.pathname.slice(prefix.length));
  } catch {
    throw new Error("The Firebase Storage URL is invalid.");
  }
  if (!storagePath || storagePath.split("/").includes("..")) {
    throw new Error("The Firebase Storage URL is invalid.");
  }
  return storagePath;
}

export async function deleteStorageObject(storagePath) {
  await getAdminStorageBucket().file(storagePath).delete({ ignoreNotFound: true });
}

export async function deletePlayerMedia(email) {
  const rawEmail = email?.trim();
  const normalizedEmail = rawEmail?.toLowerCase();
  if (!normalizedEmail || /[\\/\u0000-\u001f\u007f]/.test(rawEmail)) {
    throw new Error("Cannot delete player media without a valid email address.");
  }

  const bucket = getAdminStorageBucket();
  const [files] = await bucket.getFiles({ prefix: "players/" });
  const matchingFiles = files.filter(
    (file) => file.name.split("/")[1]?.toLowerCase() === normalizedEmail,
  );
  await Promise.all(matchingFiles.map((file) => file.delete({ ignoreNotFound: true })));
}

export async function downloadStorageObject(storagePath, maxBytes) {
  const file = getAdminStorageBucket().file(storagePath);
  const [metadata] = await file.getMetadata();
  const size = Number(metadata.size);
  if (!Number.isSafeInteger(size) || size < 1 || size > maxBytes) {
    throw new Error("The stored file is missing or exceeds the permitted file size.");
  }

  const [bytes] = await file.download();
  if (bytes.length !== size || bytes.length > maxBytes) {
    throw new Error("The stored file is incomplete or exceeds the permitted file size.");
  }
  return bytes;
}
