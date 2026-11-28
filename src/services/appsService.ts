import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  APP_CATEGORIES,
  type AppCategory,
  type StoreApp,
} from '../types/app';

const VALID_CATEGORIES = new Set<string>(
  APP_CATEGORIES.filter((c) => c !== 'All'),
);

export const BLUEPRINT_LIMITS = {
  NAME_MAX: 60,
  DESCRIPTION_MAX: 240,
  VERSION_MAX: 24,
  SIZE_MAX: 24,
  LOGO_MAX: 60000,
  URL_MAX: 1000,
  ID_MAX: 128,
} as const;

export function toSafeFirestoreId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BLUEPRINT_LIMITS.ID_MAX);
  return cleaned || `app-${Date.now().toString(36)}`;
}

function sanitizeCategory(
  category: string,
): Exclude<AppCategory, 'All'> {
  if (VALID_CATEGORIES.has(category)) {
    return category as Exclude<AppCategory, 'All'>;
  }
  return 'Utilities';
}

function formatDateFromTimestamp(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString().slice(0, 10);
  }
  if (typeof value === 'string' && value.length >= 10) {
    return value.slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

export async function checkIsCloudAdmin(
  user: {uid: string; email?: string | null; emailVerified?: boolean} | null,
): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists() && adminSnap.data()?.role === 'admin';
  } catch {
    return false;
  }
}

export function subscribePublishedApps(
  onData: (apps: StoreApp[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'apps';
  const q = query(collection(db, path), where('published', '==', true));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: StoreApp[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          name: typeof d.name === 'string' ? d.name : 'Untitled App',
          description: typeof d.description === 'string' ? d.description : '',
          category: sanitizeCategory(
            typeof d.category === 'string' ? d.category : 'Utilities',
          ),
          version: typeof d.version === 'string' ? d.version : '1.0.0',
          size: typeof d.size === 'string' ? d.size : '15 MB',
          logo: typeof d.logo === 'string' ? d.logo : '',
          url: typeof d.url === 'string' ? d.url : '',
          ratingAvg: typeof d.ratingAvg === 'number' ? d.ratingAvg : 0,
          ratingTotal: typeof d.ratingTotal === 'number' ? d.ratingTotal : 0,
          ratingVotes: typeof d.ratingVotes === 'number' ? d.ratingVotes : 0,
          downloadCount:
            typeof d.downloadCount === 'number' ? d.downloadCount : 0,
          updatedAt: formatDateFromTimestamp(d.updatedAt),
          uploadedByMe: true,
        };
      });
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export interface CreateCloudAppInput {
  id?: string;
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
): Promise<StoreApp> {
  const id = toSafeFirestoreId(
    input.id || `${input.name}-${Date.now().toString(36)}`,
  );
  const path = `apps/${id}`;

  const cleanName = input.name.trim().slice(0, BLUEPRINT_LIMITS.NAME_MAX);
  const cleanDescription = input.description
    .trim()
    .slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
  const cleanCategory = sanitizeCategory(input.category);
  const cleanVersion =
    input.version.trim().replace(/^v/i, '').slice(0, BLUEPRINT_LIMITS.VERSION_MAX) ||
    '1.0.0';
  const cleanSize =
    input.size.trim().slice(0, BLUEPRINT_LIMITS.SIZE_MAX) || '15 MB';
  const cleanLogo =
    input.logo.length <= BLUEPRINT_LIMITS.LOGO_MAX ? input.logo : '';
  const cleanUrl = input.url.trim().slice(0, BLUEPRINT_LIMITS.URL_MAX);

  const ratingAvg = Math.max(0, Math.min(5, Number(input.ratingAvg || 0)));
  const ratingTotal = Math.max(0, Number(input.ratingTotal || 0));
  const ratingVotes = Math.max(0, Number(input.ratingVotes || 0));
  const downloadCount = Math.max(0, Number(input.downloadCount || 0));

  const payload = {
    name: cleanName,
    description: cleanDescription,
    category: cleanCategory,
    version: cleanVersion,
    size: cleanSize,
    logo: cleanLogo,
    url: cleanUrl,
    ratingAvg,
    ratingTotal,
    ratingVotes,
    downloadCount,
    published: true,
    createdBy: ownerUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'apps', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id,
    name: cleanName,
    description: cleanDescription,
    category: cleanCategory,
    version: cleanVersion,
    size: cleanSize,
    logo: cleanLogo,
    url: cleanUrl,
    ratingAvg,
    ratingTotal,
    ratingVotes,
    downloadCount,
    uploadedByMe: true,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

export async function deleteCloudApp(appId: string): Promise<void> {
  const safeId = toSafeFirestoreId(appId);
  const path = `apps/${safeId}`;
  try {
    await deleteDoc(doc(db, 'apps', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function incrementCloudDownload(app: StoreApp): Promise<void> {
  const path = `apps/${app.id}`;
  try {
    await updateDoc(doc(db, 'apps', app.id), {
      downloadCount: Number(app.downloadCount || 0) + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitCloudRating(
  app: StoreApp,
  userId: string,
  score: number,
  previousScore = 0,
): Promise<void> {
  const clampedScore = Math.max(1, Math.min(5, Math.round(score)));
  const ratingRef = doc(db, 'apps', app.id, 'ratings', userId);
  const appRef = doc(db, 'apps', app.id);
  const path = `apps/${app.id}/ratings/${userId}`;

  try {
    const existingRating = await getDoc(ratingRef);
    const prev = existingRating.exists()
      ? Number(existingRating.data()?.score || 0)
      : previousScore;

    const nextVotes = Number(app.ratingVotes || 0) + (existingRating.exists() ? 0 : 1);
    const nextTotal = Math.max(
      0,
      Number(app.ratingTotal || 0) + clampedScore - prev,
    );
    const nextAvg = nextVotes > 0 ? Math.min(5, nextTotal / nextVotes) : clampedScore;

    const batch = writeBatch(db);
    if (existingRating.exists()) {
      batch.update(ratingRef, {
        score: clampedScore,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ratingRef, {
        appId: app.id,
        userId,
        score: clampedScore,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(appRef, {
      ratingTotal: nextTotal,
      ratingVotes: nextVotes,
      ratingAvg: Number(nextAvg.toFixed(2)),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
