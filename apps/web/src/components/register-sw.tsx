'use client';

import { useEffect } from 'react';

/** Registra o service worker (PWA) e pede armazenamento persistente (ADR 0011). */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.warn('Service worker não registrado', error);
    });
    void navigator.storage?.persist?.();
  }, []);
  return null;
}
