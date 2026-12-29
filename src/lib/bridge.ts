import type { AdStudioBridgeApi } from '../../electron/preload';

export const isElectron = (): boolean => typeof window !== 'undefined' && Boolean(window.adStudio);

export async function copyText(text: string): Promise<void> {
  if (window.adStudio) {
    await window.adStudio.copyToClipboard(text);
    return;
  }
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text);
  }
}

export function getBridge(): AdStudioBridgeApi | null {
  return window.adStudio ?? null;
}
