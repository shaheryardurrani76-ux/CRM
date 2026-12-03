import { deleteApp, getApp, getApps, initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import {
  createUserWithEmailAndPassword,
  getAuth,
  signOut,
  updateProfile,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyC--GQAD2IkNWvJilItd1sb8TKhNrhDqnk",
  authDomain: "personal-tracker-12.firebaseapp.com",
  projectId: "personal-tracker-12",
  storageBucket: "personal-tracker-12.firebasestorage.app",
  messagingSenderId: "369506693660",
  appId: "1:369506693660:web:40d432f84487fcc16665d9",
  measurementId: "G-07SHWF3PPL",
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export async function initAnalytics() {
  if (typeof window === "undefined") return null;
  const supported = await isSupported();
  if (!supported) return null;
  return getAnalytics(app);
}

/**
 * Creates a Firebase Auth email/password account for an employee using a temporary
 * secondary app instance so the currently signed-in Admin stays logged in.
 */
export async function provisionEmployeeCredentials(
  email: string,
  password: string,
  displayName: string
): Promise<string> {
  const secondaryName = `provision_${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);
  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      email.trim(),
      password
    );
    await updateProfile(cred.user, { displayName: displayName.trim() });
    const uid = cred.user.uid;
    await signOut(secondaryAuth);
    return uid;
  } finally {
    await deleteApp(secondaryApp).catch(() => null);
  }
}
