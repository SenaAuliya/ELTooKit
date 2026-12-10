/**
 * Utilitas Clipboard & Native Share (Aman untuk Web, Mobile Browser, & Capacitor APK)
 */

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Lanjut ke fallback textarea di bawah bila Clipboard API dibatasi oleh iframe/WebView
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export type ShareOutcome =
  | { status: 'shared' }
  | { status: 'cancelled' }
  | { status: 'fallback_copied' }
  | { status: 'unsupported' };

export async function shareSummaryText(params: {
  title: string;
  text: string;
}): Promise<ShareOutcome> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: params.title,
        text: params.text,
      });
      return { status: 'shared' };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { status: 'cancelled' };
      }
      // Jika Web Share API ditolak oleh kebijakan iframe/desktop, jatuhkan ke fallback clipboard
    }
  }

  const copied = await copyTextToClipboard(params.text);
  return copied ? { status: 'fallback_copied' } : { status: 'unsupported' };
}
