const key = 'sh-signal-url';
export function configuredSignalUrl(): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}
export function saveSignalUrl(value: string): void {
  const text = value.trim();
  if (text) {
    const url = new URL(text);
    if (
      !['ws:', 'wss:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.hash
    )
      throw new Error('Usa ws:// o wss:// sin usuario ni contraseña.');
  }
  if (text) localStorage.setItem(key, text);
  else localStorage.removeItem(key);
}
export function signalUrl(): string {
  return (
    configuredSignalUrl() ||
    import.meta.env.VITE_SIGNAL_URL ||
    `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/signal`
  );
}

/** Asks a sleeping room server to start, so it is ready when a room opens. */
export function wakeSignalServer(): void {
  const url = signalUrl();
  if (!url.startsWith('wss:') || new URL(url).host === location.host) return;
  void fetch(new URL('/health', url.replace('wss:', 'https:')), {
    mode: 'no-cors',
  }).catch(() => {
    /* Playing alone needs no server; opening a room reports the failure. */
  });
}
