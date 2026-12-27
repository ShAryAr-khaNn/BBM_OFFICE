// Installing BBM as an app. Chrome and Edge give us a prompt to show; iPhone only has Share > Add to Home Screen.
import { setUi } from './state.js';

let ask = null;
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const canAsk = () => !!ask;
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export async function install() { const p = ask; if (!p) return; ask = null; await p.prompt(); setUi({}); }

export function startApp() {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; setUi({}); });
  addEventListener('appinstalled', () => { ask = null; setUi({}); });
  if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => { /* works as a normal page */ }));
}
