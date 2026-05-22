import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc, 
  getDoc,
  getDocFromServer, 
  onSnapshot, 
  getDocs, 
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
  where,
  writeBatch,
  enableIndexedDbPersistence
} from 'firebase/firestore';
import { 
  getAuth, 
  signInWithPopup, 
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  updateProfile,
  sendPasswordResetEmail,
  User,
  setPersistence,
  browserSessionPersistence
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Enable offline persistence for "real-time" sync stability
try {
  enableIndexedDbPersistence(db).catch((err) => {
    if (err.code === 'failed-precondition') {
      console.warn('Multiple tabs open, persistence can only be enabled in one tab at a time.');
    } else if (err.code === 'unimplemented') {
      console.warn('The current browser does not support all of the features required to enable persistence');
    }
  });
} catch (err) {
  console.error('Error enabling persistence:', err);
}

export const auth = getAuth(app);

// Set persistence to Session to always show log in page on new connection
setPersistence(auth, browserSessionPersistence).catch(err => {
  console.error('Error setting persistence:', err);
});

export const googleProvider = new GoogleAuthProvider();

export const SUPER_ADMIN_EMAIL = 'anges.gildas@gmail.com';

export function isSuperAdmin(user: User | null): boolean {
  return user?.email === SUPER_ADMIN_EMAIL;
}

export async function logAction(user: User | null, action: string, entity: string, entityId: string, details: string) {
  if (!user) return;
  try {
    await addDoc(collection(db, 'auditLogs'), {
      userId: user.uid,
      userName: user.displayName || user.email,
      action,
      entity,
      entityId,
      details,
      timestamp: serverTimestamp()
    });
  } catch (error: any) {
    console.error('Failed to log action:', error?.message || error);
    if (error?.message?.includes('network-request-failed')) {
      console.warn('Network issue detected during logAction');
    }
  }
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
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
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Global connection check removal - was causing permission issues at startup
// async function testConnection() ...
// testConnection();

export { 
  OperationType,
  collection, 
  doc, 
  getDoc,
  onSnapshot, 
  getDocs, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  addDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut,
  updateProfile,
  sendPasswordResetEmail
};
export type { User };
