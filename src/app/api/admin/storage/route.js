import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/oauth";
import {
  deleteStorageObject,
  getStoragePathFromDownloadUrl,
} from "@/lib/firebaseAdminStorage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const jsonError = (message, status) => NextResponse.json({ error: message }, { status });
const managedStoragePath = /^(players\/[^/]+\/|posts\/|agent_profile_photo\/|media\/|homepage-hero\/|product_images\/)/;

export async function DELETE(request) {
  const user = await getAuthUser();
  if (!user) return jsonError("Authentication required.", 401);
  if (user.role !== "admin") return jsonError("Administrator access is required.", 403);

  let input;
  try {
    input = await request.json();
  } catch {
    return jsonError("A valid storage file is required.", 400);
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return jsonError("A valid storage file is required.", 400);
  }

  let storagePath;
  try {
    if (typeof input.storagePath === "string" && !input.downloadUrl) {
      storagePath = input.storagePath;
    } else if (typeof input.downloadUrl === "string" && !input.storagePath) {
      storagePath = getStoragePathFromDownloadUrl(input.downloadUrl);
    } else {
      return jsonError("Provide either a storage path or a Firebase download URL.", 400);
    }
  } catch (error) {
    return jsonError(error.message, 400);
  }

  if (
    !managedStoragePath.test(storagePath) ||
    storagePath.includes("\\") ||
    storagePath.split("/").some((part) => !part || part === "." || part === "..") ||
    /[\u0000-\u001f\u007f]/.test(storagePath)
  ) {
    return jsonError("The storage file is outside the managed upload folders.", 400);
  }

  try {
    await deleteStorageObject(storagePath);
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Firebase Storage file could not be deleted:", error);
    return jsonError("The storage file could not be deleted.", 500);
  }
}
