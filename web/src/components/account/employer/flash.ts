const KEY = 'ej_flash';

export function setFlash(text: string) {
  try {
    window.sessionStorage.setItem(KEY, text);
  } catch {
    return;
  }
}

export function takeFlash(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const text = window.sessionStorage.getItem(KEY);
    if (text) window.sessionStorage.removeItem(KEY);
    return text;
  } catch {
    return null;
  }
}
