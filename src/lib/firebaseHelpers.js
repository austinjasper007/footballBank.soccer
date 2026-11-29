import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase/config";

export async function registerUserWithFile({ email, password, file, displayName }) {
  // Create user
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const uid = userCredential.user.uid;

  const formData = new FormData();
  formData.append("file", file);
  const token = await userCredential.user.getIdToken();
  const response = await fetch("/api/uploads/firebase-user", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.error || "The profile image could not be uploaded securely.");
  }
  const downloadURL = result.downloadUrl;

  // Save user data to Firestore
  const userDoc = doc(db, "users", uid);
  await setDoc(userDoc, {
    uid,
    email,
    displayName,
    fileURL: downloadURL,
    createdAt: new Date(),
  });

  return { uid, downloadURL };
}
