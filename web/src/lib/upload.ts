import type { StoredFile } from '@/types/api';

type AuthRequest = <T>(path: string, options?: { method?: string; body?: unknown }) => Promise<T>;

const MAX_SIDE = 1600;
const QUALITY = 0.85;

async function shrink(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('UNSUPPORTED_IMAGE');
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('UNSUPPORTED_IMAGE');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
  if (!blob) throw new Error('UNSUPPORTED_IMAGE');
  return { blob, width, height };
}

type Presign = { uploadUrl: string; method: string; headers: Record<string, string>; uploadToken: string };

export async function uploadImage<P>(
  authRequest: AuthRequest,
  file: File,
  kind: 'profile-photo' | 'portfolio' | 'logo',
  caption?: string,
): Promise<{ file: StoredFile; profile: P }> {
  const { blob, width, height } = await shrink(file);
  const presign = await authRequest<Presign>('/uploads/presign', { method: 'POST', body: { kind, contentType: 'image/jpeg', size: blob.size } });
  let put: Response;
  try {
    put = await fetch(presign.uploadUrl, { method: presign.method, headers: presign.headers, body: blob });
  } catch {
    throw new Error('UPLOAD_MISSING');
  }
  if (!put.ok) throw new Error('UPLOAD_MISSING');
  return authRequest('/uploads/confirm', { method: 'POST', body: { uploadToken: presign.uploadToken, width, height, caption: caption || undefined } });
}
