import { type FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { type Auth, GoogleAuthProvider, getAuth } from 'firebase/auth';
import {
  type Firestore,
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
} from 'firebase/firestore';
import {
  type FirebaseStorage,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytes,
} from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

const app: FirebaseApp | null = isFirebaseConfigured
  ? getApps().length > 0
    ? getApps()[0]
    : initializeApp(firebaseConfig)
  : null;

export const db: Firestore = app ? getFirestore(app) : (null as unknown as Firestore);
export const auth: Auth = app ? getAuth(app) : (null as unknown as Auth);
export const storage: FirebaseStorage = app
  ? getStorage(app)
  : (null as unknown as FirebaseStorage);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
  if (!isFirebaseConfigured || !db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export const MAX_PDF_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
const INLINE_PDF_MAX_BYTES = 640 * 1024; // 640 KB single-doc limit
const PDF_CHUNK_CHAR_SIZE = 550_000;

export interface UploadedPdfResult {
  fileName: string;
  fileSizeBytes: number;
  pdfUrl?: string;
  pdfDataUrl?: string;
  pdfChunks?: string[];
  storageMode: 'firebase-storage' | 'firestore-inline' | 'firestore-chunked';
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected PDF file.'));
    reader.readAsDataURL(file);
  });
}

function splitIntoChunks(input: string, chunkSize: number): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < input.length; i += chunkSize) {
    chunks.push(input.slice(i, i + chunkSize));
  }
  return chunks;
}

export async function uploadMaterialPdf(
  materialId: string,
  file: File
): Promise<UploadedPdfResult> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    throw new Error('Please choose a valid .pdf file.');
  }

  if (file.size > MAX_PDF_UPLOAD_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    throw new Error(
      `PDF exceeds the 2 MB upload limit (selected file is ${sizeMb} MB). Please keep it within 2 MB or paste an external PDF URL.`
    );
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_');

  // Attempt Firebase Storage upload first (with a quick 4s guard when Storage isn't provisioned)
  if (isFirebaseConfigured && storage) {
    try {
      const storageRef = ref(storage, `study-materials/${materialId}/${safeName}`);
      const uploadPromise = uploadBytes(storageRef, file, { contentType: 'application/pdf' });
      const timeoutPromise = new Promise<never>((_, reject) =>
        window.setTimeout(() => reject(new Error('Storage upload timed out')), 4000)
      );
      await Promise.race([uploadPromise, timeoutPromise]);
      const pdfUrl = await getDownloadURL(storageRef);
      return {
        fileName: file.name,
        fileSizeBytes: file.size,
        pdfUrl,
        storageMode: 'firebase-storage',
      };
    } catch {
      // Fallback to lossless Firestore inline / chunked storage without quality loss
    }
  }

  const dataUrl = await readFileAsDataUrl(file);
  if (file.size <= INLINE_PDF_MAX_BYTES && dataUrl.length <= 900_000) {
    return {
      fileName: file.name,
      fileSizeBytes: file.size,
      pdfDataUrl: dataUrl,
      storageMode: 'firestore-inline',
    };
  }

  const pdfChunks = splitIntoChunks(dataUrl, PDF_CHUNK_CHAR_SIZE);
  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    pdfChunks,
    storageMode: 'firestore-chunked',
  };
}

export interface ResolvedPdfPayload {
  src: string;
  bytes?: Uint8Array;
}

const resolvedPdfCache = new Map<string, ResolvedPdfPayload>();

export function clearCachedMaterialPdf(materialId: string): void {
  const existing = resolvedPdfCache.get(materialId);
  if (existing?.src && existing.src.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(existing.src);
    } catch {
      // Ignore revoke error
    }
  }
  resolvedPdfCache.delete(materialId);
}

function decodeDataUrlPdf(dataUrl: string): { mime: string; bytes: Uint8Array } | null {
  if (!dataUrl.startsWith('data:')) return null;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const meta = dataUrl.slice(5, commaIdx);
  const mime = meta.split(';')[0] || 'application/pdf';
  const base64 = dataUrl.slice(commaIdx + 1).replace(/\s+/g, '');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { mime, bytes };
}

export function dataUrlToBlobUrl(dataUrl: string): string {
  const decoded = decodeDataUrlPdf(dataUrl);
  if (!decoded) return dataUrl;
  return URL.createObjectURL(
    new Blob([decoded.bytes.buffer as ArrayBuffer], { type: decoded.mime })
  );
}

export async function resolveMaterialPdfPayload(material: {
  id: string;
  pdfUrl?: string;
  pdfDataUrl?: string;
  pdfChunkCount?: number;
}): Promise<ResolvedPdfPayload | null> {
  if (material.pdfUrl) return { src: material.pdfUrl };

  const cached = resolvedPdfCache.get(material.id);
  if (cached) return cached;

  if (material.pdfDataUrl) {
    const decoded = decodeDataUrlPdf(material.pdfDataUrl);
    if (!decoded) return { src: material.pdfDataUrl };
    const blobUrl = URL.createObjectURL(
      new Blob([decoded.bytes.buffer as ArrayBuffer], { type: decoded.mime })
    );
    const payload: ResolvedPdfPayload = { src: blobUrl, bytes: decoded.bytes };
    resolvedPdfCache.set(material.id, payload);
    return payload;
  }

  if (material.pdfChunkCount && material.pdfChunkCount > 0 && isFirebaseConfigured && db) {
    const snap = await getDocs(collection(db, 'materials', material.id, 'chunks'));
    if (snap.empty) return null;
    const ordered = snap.docs
      .map((d) => {
        const data = d.data() as { index?: unknown; data?: unknown };
        const fallbackIdx = Number.parseInt(d.id, 10);
        return {
          index: typeof data.index === 'number' ? data.index : Number.isFinite(fallbackIdx) ? fallbackIdx : 0,
          data: typeof data.data === 'string' ? data.data : '',
        };
      })
      .sort((a, b) => a.index - b.index);
    const fullDataUrl = ordered.map((c) => c.data).join('');
    if (!fullDataUrl) return null;
    const decoded = decodeDataUrlPdf(fullDataUrl);
    if (!decoded) return { src: fullDataUrl };
    const blobUrl = URL.createObjectURL(
      new Blob([decoded.bytes.buffer as ArrayBuffer], { type: decoded.mime })
    );
    const payload: ResolvedPdfPayload = { src: blobUrl, bytes: decoded.bytes };
    resolvedPdfCache.set(material.id, payload);
    return payload;
  }

  return null;
}

export async function resolveMaterialPdfSrc(material: {
  id: string;
  pdfUrl?: string;
  pdfDataUrl?: string;
  pdfChunkCount?: number;
}): Promise<string | null> {
  const payload = await resolveMaterialPdfPayload(material);
  return payload?.src ?? null;
}
