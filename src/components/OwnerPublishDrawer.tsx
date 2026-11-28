import React, {useEffect, useRef, useState} from 'react';
import {
  CloudUpload,
  Download,
  ExternalLink,
  FolderGit2,
  History,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  APP_CATEGORIES,
  STORAGE_KEYS,
  type AppCategory,
  type GitHubSyncConfig,
  type StoreApp,
} from '../types/app';
import {
  compressLogoToDataUrl,
  downloadAppsJsonFile,
  normalizeApkDownloadUrl,
  publishAppsToGitHub,
  slugifyAppName,
  uploadLogoToImgBB,
} from '../utils/storeUtils';

interface OwnerPublishDrawerProps {
  open: boolean;
  apps: StoreApp[];
  onClose: () => void;
  onAddApp: (app: StoreApp) => void;
  onDeleteApp: (appId: string) => void;
  onReloadFromServer: () => Promise<void>;
  onToast: (message: string) => void;
}

type DrawerTab = 'publish' | 'history' | 'github';

const DEFAULT_SYNC_CONFIG: GitHubSyncConfig = {
  repo: '',
  branch: 'main',
  token: '',
  imgbbApiKey: '',
};

export const OwnerPublishDrawer: React.FC<OwnerPublishDrawerProps> = ({
  open,
  apps,
  onClose,
  onAddApp,
  onDeleteApp,
  onReloadFromServer,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('publish');

  // Add App form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] =
    useState<Exclude<AppCategory, 'All'>>('Utilities');
  const [version, setVersion] = useState('1.0.0');
  const [size, setSize] = useState('15 MB');
  const [downloadLink, setDownloadLink] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formStatus, setFormStatus] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // History inline delete confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // GitHub & ImgBB sync state
  const [syncConfig, setSyncConfig] = useState<GitHubSyncConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.GITHUB_CONFIG);
      if (saved) {
        return {...DEFAULT_SYNC_CONFIG, ...JSON.parse(saved)};
      }
    } catch {
      // Ignore storage read errors
    }
    return DEFAULT_SYNC_CONFIG;
  });
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [lastCommitUrl, setLastCommitUrl] = useState('');

  useEffect(() => {
    if (!open) {
      setConfirmDeleteId(null);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (logoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(logoPreview);
      }
    };
  }, [logoPreview]);

  const persistSyncConfig = (next: GitHubSyncConfig) => {
    setSyncConfig(next);
    try {
      localStorage.setItem(STORAGE_KEYS.GITHUB_CONFIG, JSON.stringify(next));
    } catch {
      // Ignore quota issues
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormStatus('Image file (PNG, JPG, WEBP) ကိုသာရွေးပါ။');
      return;
    }
    if (logoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(logoPreview);
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    setFormStatus('');
  };

  const resetPublishForm = () => {
    setName('');
    setDescription('');
    setCategory('Utilities');
    setVersion('1.0.0');
    setSize('15 MB');
    setDownloadLink('');
    setLogoFile(null);
    if (logoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(logoPreview);
    }
    setLogoPreview('');
    setFormStatus('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedDesc = description.trim();

    if (!trimmedName) {
      setFormStatus('Application name ထည့်ပေးပါ။');
      return;
    }

    let normalizedUrl = '';
    try {
      const normalized = normalizeApkDownloadUrl(downloadLink);
      normalizedUrl = normalized.url;
    } catch (err) {
      setFormStatus(
        err instanceof Error ? err.message : 'Download link မမှန်ကန်ပါ။',
      );
      return;
    }

    if (logoFile && logoFile.size > 32 * 1024 * 1024) {
      setFormStatus('Logo ပုံအရွယ်အစား 32MB ထက် မကျော်ရပါ။');
      return;
    }

    setSubmitting(true);
    setFormStatus('Logo ကို ပြင်ဆင်နေပါသည်။ ခဏစောင့်ပါ…');

    try {
      let logoUrl = '';
      if (logoFile) {
        const envKey = (import.meta.env.VITE_IMGBB_API_KEY as string | undefined) || '';
        const imgbbKey = (syncConfig.imgbbApiKey || envKey).trim();
        if (imgbbKey) {
          setFormStatus('Logo ကို ImgBB သို့ တင်နေသည်။ ခဏစောင့်ပါ…');
          logoUrl = await uploadLogoToImgBB(logoFile, imgbbKey, trimmedName);
        } else {
          setFormStatus('Logo ကို optimize လုပ်နေသည်။…');
          logoUrl = await compressLogoToDataUrl(logoFile);
        }
      }

      const today = new Date().toISOString().slice(0, 10);
      const newApp: StoreApp = {
        id: `${slugifyAppName(trimmedName)}-${Date.now().toString(36)}`,
        name: trimmedName,
        description: trimmedDesc || 'Android application available on Nox Store.',
        category,
        version: version.trim().replace(/^v/i, '') || '1.0.0',
        size: size.trim() || '15 MB',
        logo: logoUrl,
        url: normalizedUrl,
        ratingAvg: 0,
        ratingTotal: 0,
        ratingVotes: 0,
        downloadCount: 0,
        uploadedByMe: true,
        updatedAt: today,
      };

      onAddApp(newApp);
      resetPublishForm();
      setFormStatus(
        'အောင်မြင်ပါပြီ။ Nox Store ထဲမှာ App ပေါ်လာပါပြီ။ GitHub Sync tab မှ live တင်နိုင်ပါသည်။',
      );
      onToast(`${trimmedName} added to Nox Store.`);
    } catch (err) {
      setFormStatus(
        `အမှား: ${err instanceof Error ? err.message : 'Upload မအောင်မြင်ပါ။'}`,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGitHubSync = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyncing(true);
    setSyncMessage('public/apps.json ကို GitHub သို့ တင်နေပါသည်။…');
    setLastCommitUrl('');
    try {
      const result = await publishAppsToGitHub(syncConfig, apps);
      setLastCommitUrl(result.commitUrl);
      setSyncMessage(
        'GitHub သို့ အောင်မြင်စွာ တင်ပြီးပါပြီ။ Netlify က စက္ကန့်ပိုင်းအတွင်း auto-deploy လုပ်ပေးပါမည်။',
      );
      onToast('Catalog synced to GitHub!');
    } catch (err) {
      setSyncMessage(
        `အမှား: ${err instanceof Error ? err.message : 'GitHub sync မအောင်မြင်ပါ။'}`,
      );
    } finally {
      setSyncing(false);
    }
  };

  const categoriesWithoutAll = APP_CATEGORIES.filter(
    (c): c is Exclude<AppCategory, 'All'> => c !== 'All',
  );

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-[#02060f]/75 backdrop-blur-xs"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-hidden={!open}
        aria-label="Owner publishing drawer"
        className={`fixed top-0 right-0 z-50 flex h-dvh w-full max-w-[490px] flex-col border-l border-[#2c3852] bg-[#0e1729] shadow-2xl transition-transform duration-300 ease-out ${
          open ? 'translate-x-0' : 'translate-x-full pointer-events-none'
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#202c44] px-6 py-5">
          <div>
            <p className="text-xs font-semibold text-[#a995ff]">
              Nox Store Publisher
            </p>
            <h2 className="mt-0.5 font-display text-xl font-bold text-[#f5f6fb]">
              Manage Applications
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close publish panel"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#35415d] bg-[#1a253b] text-[#9aa7bf] transition-colors hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#24314a] bg-[#0a1120] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('publish')}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'publish'
                  ? 'bg-[#895cff] text-white'
                  : 'text-[#9aa7bf] hover:text-white'
              }`}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add App</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-[#895cff] text-white'
                  : 'text-[#9aa7bf] hover:text-white'
              }`}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Catalog ({apps.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('github')}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'github'
                  ? 'bg-[#895cff] text-white'
                  : 'text-[#9aa7bf] hover:text-white'
              }`}
            >
              <FolderGit2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>GitHub Sync</span>
            </button>
          </div>
        </div>

        {/* Drawer scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {activeTab === 'publish' && (
            <form onSubmit={handlePublishSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5 text-xs font-medium text-[#c5cee0]">
                  <span>Application name</span>
                  <input
                    required
                    maxLength={50}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. MiYo AI"
                    className="w-full min-h-[42px] rounded-xl border border-[#29364e] bg-[#0a1222] px-3.5 text-sm text-white placeholder:text-[#62708c] focus:border-[#895cff] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-medium text-[#c5cee0]">
                  <span>Category</span>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(
                        e.target.value as Exclude<AppCategory, 'All'>,
                      )
                    }
                    className="w-full min-h-[42px] rounded-xl border border-[#29364e] bg-[#0a1222] px-3 text-sm text-white focus:border-[#895cff] focus:outline-none"
                  >
                    {categoriesWithoutAll.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5 text-xs font-medium text-[#c5cee0]">
                <span>Short description</span>
                <input
                  maxLength={140}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What does this application do?"
                  className="w-full min-h-[42px] rounded-xl border border-[#29364e] bg-[#0a1222] px-3.5 text-sm text-white placeholder:text-[#62708c] focus:border-[#895cff] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-4">
                <label className="block space-y-1.5 text-xs font-medium text-[#c5cee0]">
                  <span>Version</span>
                  <input
                    maxLength={20}
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder="1.0.0"
                    className="w-full min-h-[42px] rounded-xl border border-[#29364e] bg-[#0a1222] px-3.5 font-mono text-sm text-white placeholder:text-[#62708c] focus:border-[#895cff] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-medium text-[#c5cee0]">
                  <span>File size</span>
                  <input
                    maxLength={20}
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="18.4 MB"
                    className="w-full min-h-[42px] rounded-xl border border-[#29364e] bg-[#0a1222] px-3.5 font-mono text-sm text-white placeholder:text-[#62708c] focus:border-[#895cff] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1.5 text-xs font-medium text-[#c5cee0]">
                <span>APK download link (Google Drive or GitHub Releases)</span>
                <input
                  type="url"
                  required
                  value={downloadLink}
                  onChange={(e) => setDownloadLink(e.target.value)}
                  placeholder="https://drive.google.com/file/d/... or https://github.com/.../releases/download/..."
                  className="w-full min-h-[42px] rounded-xl border border-[#29364e] bg-[#0a1222] px-3.5 text-sm text-white placeholder:text-[#62708c] focus:border-[#895cff] focus:outline-none"
                />
                <span className="block text-[11px] leading-relaxed text-[#8492ad]">
                  Google Drive link ဆိုလျှင် “Anyone with the link — Viewer”
                  ထားပေးပါ။ GitHub Releases APK link ကိုလည်း တိုက်ရိုက်ထည့်နိုင်ပါသည်။
                </span>
              </label>

              <label className="block space-y-1.5 text-xs font-medium text-[#c5cee0]">
                <span>Application logo (optional photo)</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="w-full rounded-xl border border-[#29364e] bg-[#0a1222] px-3 py-2.5 text-xs text-[#c5cee0] file:mr-3 file:rounded-lg file:border-0 file:bg-[#202b43] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#2a3857]"
                />
                <span className="block text-[11px] leading-relaxed text-[#8492ad]">
                  PNG, JPG, WEBP ပုံရွေးနိုင်ပါသည်။ ImgBB key မထည့်ထားလျှင်
                  အလိုအလျောက် optimize လုပ်ပြီး ထည့်သွင်းပေးပါမည်။
                </span>
              </label>

              {logoPreview && (
                <div className="flex items-center gap-3 rounded-xl border border-[#263149] bg-[#111a2b] p-3">
                  <img
                    src={logoPreview}
                    alt="Selected logo preview"
                    className="h-12 w-12 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-[#f5f6fb]">
                      {logoFile?.name}
                    </div>
                    <div className="text-[11px] text-[#8f9db5]">
                      Ready to publish
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] flex-1 rounded-xl bg-[#895cff] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#7748f5] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Publishing…' : 'Upload & Add App'}
                </button>
                <button
                  type="button"
                  onClick={resetPublishForm}
                  className="min-h-[44px] rounded-xl border border-[#35415d] bg-[#1c2740] px-4 text-sm font-medium text-[#dbe2f2] transition-colors hover:bg-[#263452] cursor-pointer"
                >
                  Clear
                </button>
              </div>

              {formStatus && (
                <p
                  aria-live="polite"
                  className="rounded-xl border border-[#2b3851] bg-[#111a2b] p-3 text-xs leading-relaxed text-[#cfd7e6]"
                >
                  {formStatus}
                </p>
              )}
            </form>
          )}

          {activeTab === 'history' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#f5f6fb]">
                    Published & Local Apps
                  </h3>
                  <p className="text-xs text-[#8f9db5]">
                    {apps.length} applications currently in catalog
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await onReloadFromServer();
                    onToast('Reloaded apps from public/apps.json');
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#35415d] bg-[#1a253b] px-3 text-xs font-medium text-[#dbe2f2] transition-colors hover:bg-[#23314d] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              {apps.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#2c3852] p-6 text-center text-xs text-[#8f9db5]">
                  No applications in the store yet.
                </p>
              ) : (
                <div className="divide-y divide-[#202c44] rounded-xl border border-[#24314a] bg-[#111a2b]">
                  {apps.map((item) => {
                    const confirming = confirmDeleteId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 px-3.5 py-3"
                      >
                        {item.logo ? (
                          <img
                            src={item.logo}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-10 w-10 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#202c44] font-display text-sm font-bold text-[#b9a8ff]">
                            {item.name.charAt(0).toUpperCase()}
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-[#f5f6fb]">
                            {item.name}
                          </div>
                          <div className="truncate text-xs text-[#8f9db5]">
                            {item.category} · v{item.version}
                            {item.uploadedByMe ? ' · Local' : ''}
                          </div>
                        </div>

                        {confirming ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteApp(item.id);
                                setConfirmDeleteId(null);
                                onToast(`${item.name} deleted.`);
                              }}
                              className="min-h-[34px] rounded-lg bg-[#8f243a] px-2.5 text-xs font-semibold text-white hover:bg-[#a92b45] cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[34px] rounded-lg border border-[#35415d] bg-[#1a253b] px-2.5 text-xs text-[#c5cee0] hover:text-white cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Delete ${item.name}`}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#6a3547] bg-[#3b1e2b] px-2.5 text-xs font-medium text-[#ffb4c4] transition-colors hover:bg-[#52273a] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'github' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-[#2a3752] bg-[#111a2b] p-4">
                <h3 className="text-sm font-bold text-[#f5f6fb]">
                  Publish Live to GitHub & Netlify
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#9aa7bf]">
                  သင့် GitHub repository ထဲက{' '}
                  <code className="font-mono text-[#b9a8ff]">
                    public/apps.json
                  </code>{' '}
                  ကို တိုက်ရိုက် update လုပ်ပေးမည်ဖြစ်ပြီး Netlify website မှာ
                  အလိုအလျောက် လူတိုင်းမြင်ရအောင် တက်သွားပါမည်။
                </p>
              </div>

              <form onSubmit={handleGitHubSync} className="space-y-3.5">
                <label className="block space-y-1.5 text-xs font-medium text-[#c5cee0]">
                  <span>GitHub Repository (username/repo)</span>
                  <input
                    value={syncConfig.repo}
                    onChange={(e) =>
                      persistSyncConfig({...syncConfig, repo: e.target.value})
                    }
                    placeholder="your-username/nox-store"
                    className="w-full min-h-[42px] rounded-xl border border-[#29364e] bg-[#0a1222] px-3.5 font-mono text-xs text-white placeholder:text-[#62708c] focus:border-[#895cff] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-medium text-[#c5cee0]">
                  <span>Branch</span>
                  <input
                    value={syncConfig.branch}
                    onChange={(e) =>
                      persistSyncConfig({...syncConfig, branch: e.target.value})
                    }
                    placeholder="main"
                    className="w-full min-h-[42px] rounded-xl border border-[#29364e] bg-[#0a1222] px-3.5 font-mono text-xs text-white placeholder:text-[#62708c] focus:border-[#895cff] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-medium text-[#c5cee0]">
                  <span>GitHub Personal Access Token (saved only on this device)</span>
                  <input
                    type="password"
                    value={syncConfig.token}
                    onChange={(e) =>
                      persistSyncConfig({...syncConfig, token: e.target.value})
                    }
                    placeholder="github_pat_..."
                    className="w-full min-h-[42px] rounded-xl border border-[#29364e] bg-[#0a1222] px-3.5 font-mono text-xs text-white placeholder:text-[#62708c] focus:border-[#895cff] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-medium text-[#c5cee0]">
                  <span>Optional: ImgBB API Key (for external logo hosting)</span>
                  <input
                    type="password"
                    value={syncConfig.imgbbApiKey}
                    onChange={(e) =>
                      persistSyncConfig({
                        ...syncConfig,
                        imgbbApiKey: e.target.value,
                      })
                    }
                    placeholder="Leave empty to use built-in logo optimizer"
                    className="w-full min-h-[42px] rounded-xl border border-[#29364e] bg-[#0a1222] px-3.5 font-mono text-xs text-white placeholder:text-[#62708c] focus:border-[#895cff] focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={syncing}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#895cff] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#7748f5] disabled:opacity-60 cursor-pointer"
                >
                  <CloudUpload className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {syncing ? 'Syncing to GitHub…' : 'Sync Catalog to GitHub'}
                  </span>
                </button>
              </form>

              {syncMessage && (
                <div className="rounded-xl border border-[#2c3852] bg-[#111a2b] p-3.5 text-xs leading-relaxed text-[#dbe2f2]">
                  <p>{syncMessage}</p>
                  {lastCommitUrl && (
                    <a
                      href={lastCommitUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1 font-semibold text-[#b9a8ff] hover:underline"
                    >
                      <span>View commit on GitHub</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}

              <div className="border-t border-[#202c44] pt-4">
                <p className="text-xs text-[#9aa7bf]">
                  Token မသုံးချင်ပါက{' '}
                  <code className="font-mono text-[#dbe2f2]">apps.json</code>{' '}
                  ဖိုင်ကို download ဆွဲပြီး GitHub repo ထဲက{' '}
                  <code className="font-mono text-[#dbe2f2]">
                    public/apps.json
                  </code>{' '}
                  မှာ တိုက်ရိုက် upload တင်နိုင်ပါသည်။
                </p>
                <button
                  type="button"
                  onClick={() => {
                    downloadAppsJsonFile(apps);
                    onToast('Downloaded apps.json for GitHub upload.');
                  }}
                  className="mt-3 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#35415d] bg-[#1a253b] px-4 text-xs font-semibold text-[#eef0ff] transition-colors hover:bg-[#23314d] cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Download apps.json for GitHub</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
