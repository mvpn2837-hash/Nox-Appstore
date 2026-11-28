import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {User} from 'firebase/auth';
import {
  OWNER_ADMIN_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
} from './firebase';
import type {AppCategory, StoreApp} from '../types/app';

const VALID_CATEGORIES = new Set<Exclude<AppCategory, 'All'>>([
  'Productivity',
  'AI & Tools',
  'Media',
  'Finance',
  'Lifestyle',
  'Utilities',
]);

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `app-${Date.now()}`;
}

function formatTimestampDate(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString().slice(0, 10);
  }
  if (typeof value === 'string' && value.length >= 10) {
    return value.slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

export function isVerifiedOwner(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase();
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isVerifiedOwner(user)) return true;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export function subscribePublishedApps(
  onData: (apps: StoreApp[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const path = 'apps';
  const q = query(collection(db, path), where('published', '==', true));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: StoreApp[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const rawCat = String(d.category || 'Utilities') as Exclude<
          AppCategory,
          'All'
        >;
        const category = VALID_CATEGORIES.has(rawCat) ? rawCat : 'Utilities';
        return {
          id: docSnap.id,
          name: String(d.name || 'Untitled App'),
          description: String(d.description || ''),
          category,
          version: String(d.version || '1.0.0'),
          size: String(d.size || '15 MB'),
          logo: String(d.logo || ''),
          url: String(d.url || ''),
          ratingAvg: Number(d.ratingAvg || 0),
          ratingTotal: Number(d.ratingTotal || 0),
          ratingVotes: Number(d.ratingVotes || 0),
          downloadCount: Number(d.downloadCount || 0),
          updatedAt: formatTimestampDate(d.updatedAt || d.createdAt),
          uploadedByMe: true,
        };
      });
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export interface CreateCloudAppInput {
  id: string;
  name: string;
  description: string;
  category: Exclude<AppCategory, 'All'>;
  version: string;
  size: string;
  logo: string;
  url: string;
  ratingAvg?: number;
  ratingTotal?: number;
  ratingVotes?: number;
  downloadCount?: number;
}

export async function createCloudApp(
  input: CreateCloudAppInput,
  ownerUid: string,
): Promise<string> {
  const safeId = sanitizeId(input.id);
  const path = `apps/${safeId}`;
  const category = VALID_CATEGORIES.has(input.category)
    ? input.category
    : 'Utilities';

  const payload = {
    name: input.name.trim().slice(0, 60) || 'Untitled App',
    description: input.description.trim().slice(0, 240),
    category,
    version: (input.version.trim().replace(/^v/i, '') || '1.0.0').slice(0, 24),
    size: (input.size.trim() || '15 MB').slice(0, 24),
    logo: input.logo.slice(0, 60000),
    url: input.url.trim().slice(0, 1000),
    ratingAvg: Math.min(5, Math.max(0, Number(input.ratingAvg || 0))),
    ratingTotal: Math.max(0, Number(input.ratingTotal || 0)),
    ratingVotes: Math.max(0, Number(input.ratingVotes || 0)),
    downloadCount: Math.max(0, Number(input.downloadCount || 0)),
    published: true,
    createdBy: sanitizeId(ownerUid),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'apps', safeId), payload);
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudApp(appId: string): Promise<void> {
  const safeId = sanitizeId(appId);
  const path = `apps/${safeId}`;
  try {
    await deleteDoc(doc(db, 'apps', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function incrementCloudDownload(app: StoreApp): Promise<void> {
  const safeId = sanitizeId(app.id);
  const path = `apps/${safeId}`;
  try {
    await updateDoc(doc(db, 'apps', safeId), {
      downloadCount: Number(app.downloadCount || 0) + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitCloudRating(
  app: StoreApp,
  score: number,
  userUid: string,
): Promise<void> {
  const safeAppId = sanitizeId(app.id);
  const safeUserId = sanitizeId(userUid);
  const clampedScore = Math.min(5, Math.max(1, Math.round(score)));
  const ratingRef = doc(db, 'apps', safeAppId, 'ratings', safeUserId);
  const appRef = doc(db, 'apps', safeAppId);

  try {
    const existingRatingSnap = await getDoc(ratingRef);
    const prevScore = existingRatingSnap.exists()
      ? Number(existingRatingSnap.data().score || 0)
      : 0;

    const nextTotal = Math.max(
      0,
      Number(app.ratingTotal || 0) + clampedScore - prevScore,
    );
    const nextVotes =
      Number(app.ratingVotes || 0) + (existingRatingSnap.exists() ? 0 : 1);
    const nextAvg = nextVotes > 0 ? Math.min(5, nextTotal / nextVotes) : clampedScore;

    const batch = writeBatch(db);
    if (existingRatingSnap.exists()) {
      batch.update(ratingRef, {
        score: clampedScore,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ratingRef, {
        appId: safeAppId,
        userId: safeUserId,
        score: clampedScore,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(appRef, {
      ratingTotal: nextTotal,
      ratingVotes: nextVotes,
      ratingAvg: nextAvg,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `apps/${safeAppId}`);
  }
}
