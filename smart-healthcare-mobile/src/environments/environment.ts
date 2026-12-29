const DEFAULT_CLOUD_URL = 'https://smarthealthcare-backend-lm9a.onrender.com';

function resolveTarget(): { isFullUrl: boolean; value: string } {
  if (typeof window === 'undefined') return { isFullUrl: true, value: DEFAULT_CLOUD_URL };
  if (typeof localStorage !== 'undefined' && !localStorage.getItem('sh_cloud_v1')) {
    localStorage.removeItem('sh_server_host');
    localStorage.setItem('sh_cloud_v1', '1');
  }
  const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('sh_server_host') : null;
  if (stored && stored.trim()) {
    const clean = stored.trim().replace(/\/+$/, '');
    if (/^https?:\/\//i.test(clean)) {
      return { isFullUrl: true, value: clean };
    }
    return { isFullUrl: false, value: clean };
  }
  return { isFullUrl: true, value: DEFAULT_CLOUD_URL };
}

export const environment = {
  production: false,
  get apiUrl(): string {
    const t = resolveTarget();
    return t.isFullUrl ? t.value : `http://${t.value}:8081`;
  },
  get aiUrl(): string {
    const t = resolveTarget();
    return t.isFullUrl ? `${t.value}/api/ai` : `http://${t.value}:5000`;
  },
  get wsUrl(): string {
    const t = resolveTarget();
    if (t.isFullUrl) {
      return `${t.value.replace(/^http/i, 'ws')}/ws`;
    }
    const proto = typeof window !== 'undefined' && window.location?.protocol === 'https:' ? 'wss' : 'ws';
    return `${proto}://${t.value}:8081/ws`;
  }
};
