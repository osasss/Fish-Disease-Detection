import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';

interface FirebaseAppletConfig extends FirebaseOptions {
  firestoreDatabaseId?: string;
}

function isPlaceholder(val: unknown): boolean {
  if (typeof val !== 'string') return true;
  const trimmed = val.trim();
  return !trimmed || trimmed.startsWith('YOUR_') || trimmed.startsWith('MY_');
}

function resolveEnvFirebaseConfig(): FirebaseAppletConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;

  if (isPlaceholder(apiKey) || isPlaceholder(projectId)) {
    return null;
  }

  return {
    apiKey: String(apiKey).trim(),
    projectId: String(projectId).trim(),
    authDomain: isPlaceholder(authDomain)
      ? `${String(projectId).trim()}.firebaseapp.com`
      : String(authDomain).trim(),
    appId: isPlaceholder(appId) ? undefined : String(appId).trim(),
    storageBucket: isPlaceholder(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET)
      ? undefined
      : String(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET).trim(),
    messagingSenderId: isPlaceholder(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID)
      ? undefined
      : String(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID).trim(),
    firestoreDatabaseId: isPlaceholder(import.meta.env.VITE_FIREBASE_DATABASE_ID)
      ? undefined
      : String(import.meta.env.VITE_FIREBASE_DATABASE_ID).trim(),
  };
}

function resolveLocalFileFirebaseConfig(): FirebaseAppletConfig | null {
  // Optional build-time lookup so cloning without firebase-applet-config.json never breaks the build
  const modules = import.meta.glob('../../firebase-applet-config.json', { eager: true }) as Record<
    string,
    { default?: FirebaseAppletConfig }
  >;
  const mod = Object.values(modules)[0];
  const cfg = mod?.default;
  if (!cfg || isPlaceholder(cfg.apiKey) || isPlaceholder(cfg.projectId)) {
    return null;
  }
  return cfg;
}

const resolvedConfig: FirebaseAppletConfig | null =
  resolveEnvFirebaseConfig() ?? resolveLocalFileFirebaseConfig();

export const isFirebaseConfigured = Boolean(resolvedConfig);

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;

if (resolvedConfig) {
  appInstance = initializeApp(resolvedConfig);
  dbInstance = resolvedConfig.firestoreDatabaseId
    ? getFirestore(appInstance, resolvedConfig.firestoreDatabaseId)
    : getFirestore(appInstance);
  authInstance = getAuth(appInstance);
  googleProviderInstance = new GoogleAuthProvider();
}

export const db = dbInstance;
export const auth = authInstance;
export const googleProvider = googleProviderInstance;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
