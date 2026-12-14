const BACKEND_URL_STORAGE_KEY = 'hack_city_backend_url_v1';

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function getBackendBaseUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get('backend');
      if (fromQuery) {
        const normalized = normalizeBaseUrl(fromQuery);
        window.localStorage.setItem(BACKEND_URL_STORAGE_KEY, normalized);
        return normalized;
      }
      const stored = window.localStorage.getItem(BACKEND_URL_STORAGE_KEY);
      if (stored) {
        return normalizeBaseUrl(stored);
      }
    } catch {
      // ignore storage / URL errors
    }
  }
  const envUrl =
    typeof import.meta !== 'undefined' &&
    typeof import.meta.env?.VITE_BACKEND_URL === 'string'
      ? import.meta.env.VITE_BACKEND_URL
      : '';
  return normalizeBaseUrl(envUrl);
}

export function setBackendBaseUrl(url: string): string {
  const normalized = normalizeBaseUrl(url);
  if (typeof window !== 'undefined') {
    try {
      if (normalized) {
        window.localStorage.setItem(BACKEND_URL_STORAGE_KEY, normalized);
      } else {
        window.localStorage.removeItem(BACKEND_URL_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }
  return normalized;
}

export function isStaticHostWithoutBackend(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.hostname.endsWith('.github.io') && !getBackendBaseUrl()
  );
}

export function buildApiUrl(pathname: string): string {
  const base = getBackendBaseUrl();
  if (!base) return pathname;
  return `${base}${pathname.startsWith('/') ? pathname : `/${pathname}`}`;
}

export function buildWebSocketUrl(pathname: string): string {
  const base = getBackendBaseUrl();
  const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  if (base) {
    const wsBase = base.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
    return `${wsBase}${normalizedPath}`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${normalizedPath}`;
}
