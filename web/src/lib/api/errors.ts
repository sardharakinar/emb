export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type Envelope<T> = { success: boolean; data?: T; meta?: unknown; error?: { code: string; message: string; details?: unknown } };

export async function readEnvelope<T>(res: Response): Promise<{ data: T; meta?: unknown }> {
  const body = (await res.json().catch(() => null)) as Envelope<T> | null;
  if (!res.ok || !body || !body.success) {
    const err = body && body.error;
    throw new ApiError(res.status, err?.code || 'NETWORK', err?.message || `Request failed (${res.status})`, err?.details);
  }
  return { data: body.data as T, meta: body.meta };
}
