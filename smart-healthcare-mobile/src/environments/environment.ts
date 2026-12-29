function resolveTarget(): { isFullUrl: boolean; value: string } {
  if (typeof window === 'undefined') return { isFullUrl: false, value: 'localhost' };
  const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('sh_server_host') : null;
  if (stored && stored.trim()) {
    const clean = stored.trim().replace(/\/+$/, '');
    if (/^https?:\/\//i.test(clean)) {
      return { isFullUrl: true, value: clean };
    }
    return { isFullUrl: false, value: clean };
  }
  const h = window.location?.hostname || 'localhost';
  if ((window.location?.protocol === 'capacitor:' || h === 'localhost') && typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)) {
    return { isFullUrl: false, value: '10.0.2.2' };
  }
  return { isFullUrl: false, value: h };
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
