import type {GitHubSyncConfig, StoreApp} from '../types/app';

export function slugifyAppName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `app-${Date.now()}`;
}

/**
 * Accepts either a Google Drive share URL (converted to direct download)
 * or a GitHub Releases / direct HTTPS APK download link.
 */
export function normalizeApkDownloadUrl(raw: string): {
  url: string;
  source: 'google-drive' | 'github' | 'direct';
} {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new Error('Link ဖော်မတ် မမှန်ကန်ပါ။ https:// ဖြင့်စသော link ထည့်ပါ။');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('HTTPS link ကိုသာ ထည့်သွင်းပေးပါ။');
  }

  // Google Drive link handling
  if (/(^|\.)drive\.google\.com$/i.test(parsed.hostname)) {
    let fileId = '';
    const match = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match) {
      fileId = match[1];
    }
    if (!fileId) {
      fileId = parsed.searchParams.get('id') || '';
    }
    if (!fileId) {
      throw new Error('Google Drive file ID ကို link ထဲမှာ မတွေ့ပါ။');
    }
    return {
      url: `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`,
      source: 'google-drive',
    };
  }

  // GitHub release or raw APK link handling
  if (/(^|\.)(github\.com|githubusercontent\.com)$/i.test(parsed.hostname)) {
    return {
      url: parsed.toString(),
      source: 'github',
    };
  }

  return {
    url: parsed.toString(),
    source: 'direct',
  };
}

export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}

export async function uploadLogoToImgBB(
  file: File,
  apiKey: string,
  appName: string,
): Promise<string> {
  const form = new FormData();
  form.append('image', file);
  form.append(
    'name',
    (appName.trim() || 'nox-app-logo').replace(/[^a-z0-9_-]/gi, '-'),
  );

  const response = await fetch(
    `https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey.trim())}`,
    {
      method: 'POST',
      body: form,
    },
  );
  const data = await response.json();
  if (!response.ok || !data.success || !data.data?.url) {
    throw new Error(
      data.error?.message ||
        'ImgBB upload မအောင်မြင်ပါ။ API key ကိုစစ်ဆေးပါ။',
    );
  }
  return data.data.url as string;
}

/**
 * Compresses an uploaded app logo into a crisp 160x160 data URL so uploads work
 * offline and cleanly in GitHub apps.json even without an external ImgBB API key.
 */
export function compressLogoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ပုံဖိုင်ကို ဖတ်၍မရပါ။'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Image ဖိုင် မမှန်ကန်ပါ။'));
      img.onload = () => {
        const drawAtSize = (targetSize: number, quality: number): string => {
          const canvas = document.createElement('canvas');
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Canvas context မရရှိပါ။');
          }
          const scale = Math.max(targetSize / img.width, targetSize / img.height);
          const drawW = img.width * scale;
          const drawH = img.height * scale;
          const offsetX = (targetSize - drawW) / 2;
          const offsetY = (targetSize - drawH) / 2;
          ctx.clearRect(0, 0, targetSize, targetSize);
          ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
          const webp = canvas.toDataURL('image/webp', quality);
          if (webp.startsWith('data:image/webp')) {
            return webp;
          }
          return canvas.toDataURL('image/jpeg', quality);
        };

        try {
          let result = drawAtSize(160, 0.82);
          if (result.length > 54000) {
            result = drawAtSize(128, 0.72);
          }
          if (result.length > 54000) {
            result = drawAtSize(96, 0.65);
          }
          resolve(result);
        } catch (err) {
          reject(err);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function encodeBase64Utf8(content: string): string {
  const bytes = new TextEncoder().encode(content);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Commits the current catalog directly to public/apps.json in the owner's GitHub repo.
 * Netlify detects the commit and publishes the updated apps live to every visitor.
 */
export async function publishAppsToGitHub(
  config: GitHubSyncConfig,
  apps: StoreApp[],
): Promise<{commitUrl: string}> {
  const repoClean = config.repo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  if (!/^[^/\s]+\/[^/\s]+$/.test(repoClean)) {
    throw new Error('GitHub repo ကို "username/repository" ပုံစံဖြင့် ထည့်ပါ။');
  }
  const branch = config.branch.trim() || 'main';
  const token = config.token.trim();
  if (!token) {
    throw new Error('GitHub Personal Access Token ထည့်သွင်းပေးပါ။');
  }

  const filePath = 'public/apps.json';
  const apiUrl = `https://api.github.com/repos/${repoClean}/contents/${filePath}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };

  // Strip local-only user rating fields before committing shared catalog
  const exportableApps = apps.map(({myRating: _myRating, ...rest}) => rest);
  const jsonContent = `${JSON.stringify(exportableApps, null, 2)}\n`;

  let existingSha: string | undefined;
  const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, {
    headers,
  });
  if (getRes.ok) {
    const existing = await getRes.json();
    existingSha = existing.sha;
  } else if (getRes.status !== 404) {
    const errData = await getRes.json().catch(() => ({}));
    throw new Error(
      errData.message || `GitHub repo ကို ချိတ်ဆက်၍မရပါ (${getRes.status})။`,
    );
  }

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: `Update Nox Store catalog (${exportableApps.length} apps)`,
      content: encodeBase64Utf8(jsonContent),
      branch,
      ...(existingSha ? {sha: existingSha} : {}),
    }),
  });

  const putData = await putRes.json().catch(() => ({}));
  if (!putRes.ok) {
    throw new Error(
      putData.message || `GitHub sync မအောင်မြင်ပါ (${putRes.status})။`,
    );
  }

  return {
    commitUrl:
      putData.commit?.html_url || `https://github.com/${repoClean}/blob/${branch}/${filePath}`,
  };
}

export function downloadAppsJsonFile(apps: StoreApp[]): void {
  const exportableApps = apps.map(({myRating: _myRating, ...rest}) => rest);
  const blob = new Blob([`${JSON.stringify(exportableApps, null, 2)}\n`], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'apps.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const APP_GRADIENTS = [
  'from-[#895cff] to-[#4b63ff]',
  'from-[#5d6bff] to-[#35bde8]',
  'from-[#7c5cff] to-[#a855f7]',
  'from-[#3b82f6] to-[#2dd4bf]',
  'from-[#6366f1] to-[#38bdf8]',
  'from-[#8b5cf6] to-[#ec4899]',
];

export function getAppGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return APP_GRADIENTS[Math.abs(hash) % APP_GRADIENTS.length];
}
