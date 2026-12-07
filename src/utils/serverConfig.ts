const STORAGE_KEY = 'ipl_auction_server_url';

function normalizeServerOrigin(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

export function getCustomServerUrl(): string {
  if (typeof window === 'undefined') return '';

  // Allow sharing a link with ?server=https://... to auto-configure custom backend
  try {
    const params = new URLSearchParams(window.location.search);
    const paramServer = params.get('server');
    if (paramServer) {
      const normalized = normalizeServerOrigin(paramServer);
      if (normalized) {
        localStorage.setItem(STORAGE_KEY, normalized);
        return normalized;
      }
    }
  } catch {
    // Ignore URL/storage errors
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const normalized = normalizeServerOrigin(stored);
      if (normalized) return normalized;
    }
  } catch {
    // Ignore storage errors
  }

  const envUrl =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_BACKEND_URL
      ? String(import.meta.env.VITE_BACKEND_URL)
      : '';
  return normalizeServerOrigin(envUrl);
}

export function setCustomServerUrl(rawUrl: string): string {
  const normalized = normalizeServerOrigin(rawUrl);
  if (typeof window !== 'undefined') {
    try {
      if (normalized) {
        localStorage.setItem(STORAGE_KEY, normalized);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
  return normalized;
}

export function getApiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const customOrigin = getCustomServerUrl();
  if (customOrigin) {
    return `${customOrigin}${cleanPath}`;
  }
  return cleanPath;
}

export function getWsUrl(): string {
  if (typeof window === 'undefined') return 'ws://localhost:3000/ws';
  const customOrigin = getCustomServerUrl();
  if (customOrigin) {
    const parsed = new URL(customOrigin);
    const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProtocol}//${parsed.host}/ws`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}
