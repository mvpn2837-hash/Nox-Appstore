import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {ArrowUpDown, Search, X} from 'lucide-react';
import {AppCard} from './components/AppCard';
import {AppDetailModal} from './components/AppDetailModal';
import {OfflineIndicator} from './components/OfflineIndicator';
import {OwnerPasswordModal} from './components/OwnerPasswordModal';
import {OwnerPublishDrawer} from './components/OwnerPublishDrawer';
import {PWAInstallButton} from './components/PWAInstallButton';
import {auth, googleProvider} from './firebase';
import {
  checkIsCloudAdmin,
  createCloudApp,
  deleteCloudApp,
  incrementCloudDownload,
  submitCloudRating,
  subscribePublishedApps,
  type CreateCloudAppInput,
} from './services/appsService';
import {
  APP_CATEGORIES,
  STORAGE_KEYS,
  type AppCategory,
  type SortOption,
  type StoreApp,
} from './types/app';

const FALLBACK_STARTER_APPS: StoreApp[] = [
  {
    id: 'lumio',
    name: 'Lumio',
    description:
      'Plan & create beautifully with structured daily workspaces and offline notes.',
    category: 'Productivity',
    version: '2.4.1',
    size: '18.4 MB',
    logo: '',
    url: '',
    ratingAvg: 4.9,
    ratingTotal: 49,
    ratingVotes: 10,
    downloadCount: 1240,
    updatedAt: '2026-11-18',
  },
  {
    id: 'focusly',
    name: 'Focusly',
    description:
      'Deep work timer and distraction blocker crafted for focused sessions.',
    category: 'Productivity',
    version: '1.9.0',
    size: '11.2 MB',
    logo: '',
    url: '',
    ratingAvg: 4.8,
    ratingTotal: 48,
    ratingVotes: 10,
    downloadCount: 840,
    updatedAt: '2026-11-12',
  },
  {
    id: 'canvas-ai',
    name: 'Canvas AI',
    description:
      'Create graphics, mockups, and visual assets directly on mobile without limits.',
    category: 'AI & Tools',
    version: '3.1.2',
    size: '34.6 MB',
    logo: '',
    url: '',
    ratingAvg: 4.9,
    ratingTotal: 49,
    ratingVotes: 10,
    downloadCount: 2410,
    updatedAt: '2026-11-22',
  },
  {
    id: 'drift-music',
    name: 'Drift Music',
    description:
      'Lossless ambient player and offline playlist manager for your daily flow.',
    category: 'Media',
    version: '4.0.3',
    size: '22.8 MB',
    logo: '',
    url: '',
    ratingAvg: 4.7,
    ratingTotal: 47,
    ratingVotes: 10,
    downloadCount: 5120,
    updatedAt: '2026-11-20',
  },
  {
    id: 'pocketwise',
    name: 'Pocketwise',
    description:
      'Money, made simple — track expenses, savings goals, and monthly budgets.',
    category: 'Finance',
    version: '2.1.5',
    size: '14.5 MB',
    logo: '',
    url: '',
    ratingAvg: 4.8,
    ratingTotal: 48,
    ratingVotes: 10,
    downloadCount: 760,
    updatedAt: '2026-11-08',
  },
  {
    id: 'mellow',
    name: 'Mellow',
    description:
      'A better daily rhythm with calm sleep sounds, breathing exercises, and habits.',
    category: 'Lifestyle',
    version: '1.6.4',
    size: '16.9 MB',
    logo: '',
    url: '',
    ratingAvg: 4.6,
    ratingTotal: 46,
    ratingVotes: 10,
    downloadCount: 1830,
    updatedAt: '2026-11-15',
  },
];

function readLocalRatings(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.RATINGS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function readLocalDownloads(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DOWNLOADS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function readLegacyLocalUploads(): StoreApp[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.APPS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as StoreApp[]).filter((item) => item.uploadedByMe);
  } catch {
    return [];
  }
}

export default function App() {
  const [cloudApps, setCloudApps] = useState<StoreApp[]>([]);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [starterApps, setStarterApps] = useState<StoreApp[]>(
    FALLBACK_STARTER_APPS,
  );
  const [legacyLocalApps, setLegacyLocalApps] = useState<StoreApp[]>(() =>
    readLegacyLocalUploads(),
  );

  const [localRatings, setLocalRatings] = useState<Record<string, number>>(() =>
    readLocalRatings(),
  );
  const [localDownloadOffsets, setLocalDownloadOffsets] = useState<
    Record<string, number>
  >(() => readLocalDownloads());

  // Firebase Auth state
  const [user, setUser] = useState<User | null>(null);
  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<AppCategory>('All');
  const [sortBy, setSortBy] = useState<SortOption>('popular');

  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [toastMessage, setToastMessage] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage('');
    }, 2600);
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      const admin = await checkIsCloudAdmin(nextUser);
      setIsCloudAdmin(admin);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to real-time published apps in Firebase Firestore across all browsers/devices
  useEffect(() => {
    const unsubscribe = subscribePublishedApps(
      (liveApps) => {
        setCloudApps(liveApps);
        setCloudLoaded(true);
      },
      () => {
        setCloudLoaded(true);
      },
    );
    return () => unsubscribe();
  }, []);

  // Load fallback starter catalog from /apps.json if Firestore has no apps yet
  useEffect(() => {
    let active = true;
    fetch('/apps.json', {cache: 'no-cache'})
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setStarterApps(data as StoreApp[]);
        }
      })
      .catch(() => {
        // Use built-in FALLBACK_STARTER_APPS silently
      });
    return () => {
      active = false;
    };
  }, []);

  // Compute displayed catalog: live Firestore apps take priority so every browser stays 100% synced
  const cloudIdSet = useMemo(
    () => new Set(cloudApps.map((a) => a.id)),
    [cloudApps],
  );

  const unmigratedLocalApps = useMemo(
    () => legacyLocalApps.filter((item) => !cloudIdSet.has(item.id)),
    [legacyLocalApps, cloudIdSet],
  );

  const apps = useMemo(() => {
    const baseList = cloudApps.length > 0 ? cloudApps : starterApps;
    return baseList.map((item) => {
      const myRating = localRatings[item.id];
      const extraDownloads = localDownloadOffsets[item.id] || 0;
      const isCloudItem = cloudIdSet.has(item.id);
      return {
        ...item,
        myRating: myRating ?? item.myRating,
        downloadCount:
          Number(item.downloadCount || 0) + (isCloudItem ? 0 : extraDownloads),
      };
    });
  }, [cloudApps, starterApps, localRatings, localDownloadOffsets, cloudIdSet]);

  // Open deep-linked app (?app=id-or-name) if present in URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const target = params.get('app')?.trim().toLowerCase();
    if (!target || apps.length === 0) return;
    const found = apps.find(
      (a) =>
        a.id.toLowerCase() === target || a.name.toLowerCase() === target,
    );
    if (found) {
      setSelectedAppId(found.id);
    }
  }, [apps]);

  // Escape key closes overlays
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPasswordModalOpen(false);
        setDrawerOpen(false);
        setSelectedAppId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Lock body scroll when drawer is open
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  // Prevent long-press context menu and text copying outside form inputs
  useEffect(() => {
    const isEditable = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(
        target.closest('input, textarea, [contenteditable="true"]'),
      );
    };

    const handleCopy = (e: ClipboardEvent) => {
      if (!isEditable(e.target)) {
        e.preventDefault();
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (!isEditable(e.target)) {
        e.preventDefault();
      }
    };

    document.addEventListener('copy', handleCopy);
    document.addEventListener('contextmenu', handleContextMenu);
    return () => {
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, []);

  const handleSignInGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    const admin = await checkIsCloudAdmin(cred.user);
    setIsCloudAdmin(admin);
    if (admin) {
      showToast('Connected as Nox Store Owner!');
    } else {
      showToast('Signed in, but this account is not the store owner.');
    }
  }, [showToast]);

  const handleSignOutGoogle = useCallback(async () => {
    await signOut(auth);
    setIsCloudAdmin(false);
    showToast('Signed out.');
  }, [showToast]);

  const handlePublishCloudApp = useCallback(
    async (input: CreateCloudAppInput) => {
      if (!user || !isCloudAdmin) {
        throw new Error('Owner Google Sign-In လိုအပ်ပါသည်။');
      }
      await createCloudApp(input, user.uid);
    },
    [user, isCloudAdmin],
  );

  const handleDeleteCloudApp = useCallback(
    async (appId: string) => {
      if (!user || !isCloudAdmin) {
        throw new Error('Owner Google Sign-In လိုအပ်ပါသည်။');
      }
      await deleteCloudApp(appId);
      if (selectedAppId === appId) {
        setSelectedAppId(null);
      }
    },
    [user, isCloudAdmin, selectedAppId],
  );

  const handleSyncLocalAppsToCloud = useCallback(async () => {
    if (!user || !isCloudAdmin) {
      throw new Error('Owner Google Sign-In လိုအပ်ပါသည်။');
    }
    let uploaded = 0;
    for (const localApp of unmigratedLocalApps) {
      await createCloudApp(
        {
          id: localApp.id,
          name: localApp.name,
          description: localApp.description,
          category: localApp.category,
          version: localApp.version,
          size: localApp.size,
          logo: localApp.logo,
          url: localApp.url,
          ratingAvg: localApp.ratingAvg,
          ratingTotal: localApp.ratingTotal,
          ratingVotes: localApp.ratingVotes,
          downloadCount: localApp.downloadCount,
        },
        user.uid,
      );
      uploaded += 1;
    }
    setLegacyLocalApps([]);
    try {
      localStorage.removeItem(STORAGE_KEYS.APPS);
    } catch {
      // Ignore storage cleanup errors
    }
    return uploaded;
  }, [user, isCloudAdmin, unmigratedLocalApps]);

  const handleRateApp = useCallback(
    (appId: string, score: number) => {
      const prevMine = localRatings[appId] || 0;
      const nextRatings = {...localRatings, [appId]: score};
      setLocalRatings(nextRatings);
      try {
        localStorage.setItem(STORAGE_KEYS.RATINGS, JSON.stringify(nextRatings));
      } catch {
        // Ignore quota errors
      }

      const targetApp = cloudApps.find((item) => item.id === appId);
      if (targetApp && user && user.emailVerified) {
        void submitCloudRating(targetApp, user.uid, score, prevMine).catch(
          () => {
            // Local rating already recorded cleanly
          },
        );
      } else if (!targetApp) {
        setStarterApps((prev) =>
          prev.map((item) => {
            if (item.id !== appId) return item;
            const nextTotal = Number(item.ratingTotal || 0) + score - prevMine;
            const nextVotes =
              Number(item.ratingVotes || 0) + (prevMine ? 0 : 1);
            const nextAvg = nextVotes > 0 ? nextTotal / nextVotes : score;
            return {
              ...item,
              ratingTotal: nextTotal,
              ratingVotes: nextVotes,
              ratingAvg: nextAvg,
            };
          }),
        );
      }

      showToast(`Thanks for rating ${score} stars!`);
    },
    [localRatings, cloudApps, user, showToast],
  );

  const handleDownloadApp = useCallback(
    (appId: string) => {
      const targetCloud = cloudApps.find((item) => item.id === appId);
      if (targetCloud && user && user.emailVerified) {
        void incrementCloudDownload(targetCloud).catch(() => {
          // Non-blocking download metric update
        });
        return;
      }

      const nextOffsets = {
        ...localDownloadOffsets,
        [appId]: (localDownloadOffsets[appId] || 0) + 1,
      };
      setLocalDownloadOffsets(nextOffsets);
      try {
        localStorage.setItem(
          STORAGE_KEYS.DOWNLOADS,
          JSON.stringify(nextOffsets),
        );
      } catch {
        // Ignore quota errors
      }
    },
    [cloudApps, user, localDownloadOffsets],
  );

  const handleCopyLink = useCallback(
    async (app: StoreApp) => {
      const shareLink =
        app.url ||
        `${window.location.origin}${window.location.pathname}?app=${encodeURIComponent(app.id)}`;
      try {
        await navigator.clipboard.writeText(shareLink);
        showToast('Download link copied!');
      } catch {
        showToast('Copy မလုပ်နိုင်ပါ။');
      }
    },
    [showToast],
  );

  const filteredApps = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = apps.filter((item) => {
      const matchesCategory =
        activeCategory === 'All' || item.category === activeCategory;
      if (!matchesCategory) return false;
      if (!query) return true;
      return `${item.name} ${item.description} ${item.category}`
        .toLowerCase()
        .includes(query);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'rating') {
        return (b.ratingAvg || 0) - (a.ratingAvg || 0);
      }
      if (sortBy === 'newest') {
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      }
      return (b.downloadCount || 0) - (a.downloadCount || 0);
    });
  }, [apps, searchQuery, activeCategory, sortBy]);

  const selectedApp = useMemo(
    () => apps.find((item) => item.id === selectedAppId) || null,
    [apps, selectedAppId],
  );

  const totalDownloads = useMemo(
    () => apps.reduce((sum, item) => sum + Number(item.downloadCount || 0), 0),
    [apps],
  );

  return (
    <div className="min-h-dvh bg-[#080d19] text-[#f5f6fb]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#1c263b] bg-[#0b1222]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Brand mark (single-line, opens Owner Access) */}
          <button
            type="button"
            onClick={() => setPasswordModalOpen(true)}
            title="Open Owner Publish Panel"
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 font-display text-lg font-extrabold tracking-tight text-white transition-opacity hover:opacity-90 cursor-pointer"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#895cff] to-[#35bde8]">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 text-white"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2.5L14.4 9.6L21.5 12L14.4 14.4L12 21.5L9.6 14.4L2.5 12L9.6 9.6L12 2.5Z" />
              </svg>
            </span>
            <span>Nox Store</span>
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9aa7bf]"
          >
            <a
              href="#discover"
              onClick={() => {
                setActiveCategory('All');
                setSortBy('popular');
              }}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
            >
              Discover
            </a>
            <a
              href="#categories"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
            >
              Categories
            </a>
            <a
              href="#discover"
              onClick={() => setSortBy('rating')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
            >
              Top Rated
            </a>
            <a
              href="#discover"
              onClick={() => setSortBy('newest')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
            >
              Newest
            </a>
          </nav>

          {/* Zone 3: Single primary action (PWA Install) */}
          <div className="flex items-center shrink-0">
            <PWAInstallButton variant="header" onToast={showToast} />
          </div>
        </div>
      </header>

      {/* Main Application Storefront */}
      <main id="discover" className="mx-auto max-w-6xl px-4 pt-10 pb-20 sm:px-6">
        {/* Storefront Heading & Search Toolbar */}
        <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#f5f6fb] sm:text-4xl">
              Discover applications
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#9aa7bf] sm:text-base">
              Curated Android applications with direct APK downloads, instant
              ratings, and offline installable web app support.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 text-xs text-[#8492ad]">
              <span className="font-mono tabular-nums text-[#cfd7e6]">
                {apps.length} applications
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {totalDownloads.toLocaleString()} total downloads
              </span>
              <span aria-hidden="true">·</span>
              <span>Direct APK links</span>
            </div>
          </div>

          {/* Search & Sort Controls */}
          <div className="flex w-full flex-col gap-2.5 sm:flex-row lg:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7f8da8]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search applications..."
                aria-label="Search applications"
                className="w-full min-h-[44px] rounded-xl border border-[#263149] bg-[#111a2b] pr-9 pl-10 text-sm text-white placeholder:text-[#7886a1] focus:border-[#895cff] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#8f9db5] hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <label className="relative inline-flex items-center">
              <ArrowUpDown
                className="pointer-events-none absolute left-3 h-4 w-4 text-[#7f8da8]"
                aria-hidden="true"
              />
              <span className="sr-only">Sort applications</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="min-h-[44px] w-full rounded-xl border border-[#263149] bg-[#111a2b] pr-8 pl-9 text-sm font-medium text-[#dbe2f2] focus:border-[#895cff] focus:outline-none sm:w-auto cursor-pointer"
              >
                <option value="popular">Most Popular</option>
                <option value="rating">Top Rated</option>
                <option value="newest">Recently Updated</option>
              </select>
            </label>
          </div>
        </section>

        {/* Interactive Category Filter Bar */}
        <section
          id="categories"
          aria-label="Filter applications by category"
          className="mt-8 flex items-center gap-2 overflow-x-auto pb-2"
        >
          {APP_CATEGORIES.map((category) => {
            const active = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setActiveCategory(category)}
                className={`min-h-[40px] rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#895cff] text-white'
                    : 'border border-[#24314a] bg-[#111a2b] text-[#a3b0c7] hover:border-[#374769] hover:text-white'
                }`}
              >
                {category}
              </button>
            );
          })}
        </section>

        {/* Applications Grid */}
        <section aria-label="Application catalog" className="mt-6">
          {!cloudLoaded && apps.length === 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-56 animate-pulse rounded-2xl border border-[#202c44] bg-[#111a2b]"
                />
              ))}
            </div>
          ) : filteredApps.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredApps.map((app) => (
                <AppCard
                  key={app.id}
                  app={app}
                  onRate={handleRateApp}
                  onDownload={handleDownloadApp}
                  onCopyLink={handleCopyLink}
                  onSelect={(item) => setSelectedAppId(item.id)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#2b3851] bg-[#0d1526] px-6 py-14 text-center">
              <p className="text-base font-semibold text-[#dbe2f2]">
                No matching applications found
              </p>
              <p className="mt-1.5 text-sm text-[#8f9db5]">
                Try a different keyword or switch back to all categories.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('All');
                }}
                className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#35415d] bg-[#1a253b] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#23314d] cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          )}
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#1a2438] bg-[#070c16]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-7 text-xs text-[#8492ad] sm:flex-row sm:px-6">
          <p>
            © {new Date().getFullYear()} Nox Store. Dedicated application
            storefront.
          </p>
          <div className="flex items-center gap-5">
            <a href="#discover" className="hover:text-white transition-colors">
              Discover
            </a>
            <button
              type="button"
              onClick={() => setPasswordModalOpen(true)}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Owner Access
            </button>
          </div>
        </div>
      </footer>

      {/* Overlays */}
      <AppDetailModal
        app={selectedApp}
        onClose={() => setSelectedAppId(null)}
        onRate={handleRateApp}
        onDownload={handleDownloadApp}
        onCopyLink={handleCopyLink}
      />

      <OwnerPasswordModal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        onUnlock={() => {
          setPasswordModalOpen(false);
          setDrawerOpen(true);
        }}
      />

      <OwnerPublishDrawer
        open={drawerOpen}
        user={user}
        isCloudAdmin={isCloudAdmin}
        authLoading={authLoading}
        cloudApps={cloudApps}
        localOnlyApps={unmigratedLocalApps}
        onClose={() => setDrawerOpen(false)}
        onSignInGoogle={handleSignInGoogle}
        onSignOutGoogle={handleSignOutGoogle}
        onPublishCloudApp={handlePublishCloudApp}
        onDeleteCloudApp={handleDeleteCloudApp}
        onSyncLocalAppsToCloud={handleSyncLocalAppsToCloud}
        onToast={showToast}
      />

      <OfflineIndicator />

      {/* Toast Notification */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[#35415d] bg-[#1a253b] px-4 py-2.5 text-sm font-medium text-[#f5f6fb] shadow-xl transition-all duration-200 pointer-events-none ${
          toastMessage
            ? 'translate-y-0 opacity-100'
            : 'translate-y-4 opacity-0'
        }`}
      >
        {toastMessage}
      </div>
    </div>
  );
}
