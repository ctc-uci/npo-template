import { existsSync, readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

import firebaseAdmin, { type ServiceAccount } from "firebase-admin";

// esbuild shims import.meta.url when compiling to CJS for Lambda; works
// natively in ESM for local development via tsx.
const __dirname = dirname(fileURLToPath(import.meta.url));

const getServiceAccount = (): ServiceAccount => {
  // Production: FIREBASE_ADMIN_SDK env var holds the full JSON as a string.
  // Set via: npx sst secret set FirebaseAdminSdk "$(cat server/config/firebase-adminsdk.json)"
  if (process.env.FIREBASE_ADMIN_SDK) {
    return JSON.parse(process.env.FIREBASE_ADMIN_SDK) as ServiceAccount;
  }

  // Local development: load from the gitignored service account file.
  const localPath = join(__dirname, "firebase-adminsdk.json");
  if (existsSync(localPath)) {
    return JSON.parse(readFileSync(localPath, "utf-8")) as ServiceAccount;
  }

  throw new Error(
    "Firebase Admin SDK not configured. " +
      "Set the FIREBASE_ADMIN_SDK environment variable or add server/config/firebase-adminsdk.json."
  );
};

export const admin = firebaseAdmin.initializeApp({
  credential: firebaseAdmin.credential.cert(getServiceAccount()),
});
