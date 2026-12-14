import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  OrganizedFileDecision,
  RequiredDocumentSpec,
} from '../shared/schemes';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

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
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export interface ApplicantProfileDoc {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  stateUt: string;
  district: string;
  applicantCategory: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StoredPacket {
  packetId: string;
  ownerId: string;
  schemeId: string;
  schemeTitle: string;
  ministryOrDept: string;
  stateUt: string;
  applicantName: string;
  applicantCategory: string;
  officialPortal: string;
  governmentGuidelines: string;
  requiredDocs: RequiredDocumentSpec[];
  arrangedFiles: OrganizedFileDecision[];
  excludedFiles: OrganizedFileDecision[];
  missingDocs: string[];
  readinessSummary: string;
  status: 'checklist_ready' | 'arranged' | 'submitted';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;

export function generateSafeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const id = `${prefix}_${randomPart}`;
  return VALID_ID_RE.test(id) ? id : `${prefix}_${Date.now()}`;
}

export async function getApplicantProfile(uid: string): Promise<ApplicantProfileDoc | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    return {
      uid: String(raw.uid || uid),
      fullName: String(raw.fullName || ''),
      email: String(raw.email || ''),
      phone: String(raw.phone || ''),
      stateUt: String(raw.stateUt || raw.jurisdiction || 'Maharashtra'),
      district: String(raw.district || ''),
      applicantCategory: String(raw.applicantCategory || 'General'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveApplicantProfile(
  uid: string,
  profile: Omit<ApplicantProfileDoc, 'uid' | 'createdAt' | 'updatedAt'>,
  isExisting: boolean
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const sanitized = {
    fullName: profile.fullName.trim().slice(0, 120) || 'Applicant',
    email: profile.email.trim().slice(0, 160),
    phone: profile.phone.trim().slice(0, 40),
    stateUt: profile.stateUt.trim().slice(0, 80) || 'All India (Central Scheme)',
    district: profile.district.trim().slice(0, 80),
    applicantCategory: profile.applicantCategory.trim().slice(0, 50) || 'General',
  };

  try {
    if (isExisting) {
      await updateDoc(ref, {
        ...sanitized,
        address: deleteField(),
        jurisdiction: deleteField(),
        taxIdLast4: deleteField(),
        entityType: deleteField(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function fetchUserPackets(uid: string): Promise<StoredPacket[]> {
  const path = 'packets';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StoredPacket);
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : String(error);
    if (rawMsg.toLowerCase().includes('index')) {
      try {
        const fallbackQ = query(
          collection(db, path),
          where('ownerId', '==', uid),
          limit(30)
        );
        const snap = await getDocs(fallbackQ);
        return snap.docs
          .map((d) => d.data() as StoredPacket)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createStoredPacket(
  uid: string,
  input: Omit<StoredPacket, 'packetId' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<StoredPacket> {
  const packetId = generateSafeId('pkt');
  const path = `packets/${packetId}`;

  const docPayload = {
    packetId,
    ownerId: uid,
    schemeId: input.schemeId.slice(0, 80),
    schemeTitle: input.schemeTitle.slice(0, 180),
    ministryOrDept: input.ministryOrDept.slice(0, 160),
    stateUt: input.stateUt.slice(0, 80),
    applicantName: input.applicantName.slice(0, 120) || 'Applicant',
    applicantCategory: input.applicantCategory.slice(0, 50),
    officialPortal: input.officialPortal.slice(0, 120),
    governmentGuidelines: input.governmentGuidelines.slice(0, 2000),
    requiredDocs: input.requiredDocs.slice(0, 20),
    arrangedFiles: input.arrangedFiles.slice(0, 15),
    excludedFiles: input.excludedFiles.slice(0, 15),
    missingDocs: input.missingDocs.slice(0, 20),
    readinessSummary: input.readinessSummary.slice(0, 1000),
    status: input.status === 'submitted' ? ('arranged' as const) : input.status,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'packets', packetId), docPayload);
    return {
      ...docPayload,
      createdAt: undefined,
      updatedAt: undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePacketOrganization(
  packetId: string,
  data: {
    arrangedFiles: OrganizedFileDecision[];
    excludedFiles: OrganizedFileDecision[];
    missingDocs: string[];
    readinessSummary: string;
    status: 'checklist_ready' | 'arranged';
  }
): Promise<void> {
  const path = `packets/${packetId}`;
  try {
    await updateDoc(doc(db, 'packets', packetId), {
      arrangedFiles: data.arrangedFiles.slice(0, 15),
      excludedFiles: data.excludedFiles.slice(0, 15),
      missingDocs: data.missingDocs.slice(0, 20),
      readinessSummary: data.readinessSummary.slice(0, 1000),
      status: data.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markPacketSubmitted(packetId: string): Promise<void> {
  const path = `packets/${packetId}`;
  try {
    await updateDoc(doc(db, 'packets', packetId), {
      status: 'submitted',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePacket(packetId: string): Promise<void> {
  const path = `packets/${packetId}`;
  try {
    await deleteDoc(doc(db, 'packets', packetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
