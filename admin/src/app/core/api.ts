import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { PageMeta, Paged } from './models';

interface Envelope<T> {
  success: boolean;
  data: T;
  meta?: PageMeta;
}

export interface FieldProblem {
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: FieldProblem[] = [],
  ) {
    super(message);
  }
}

export type Query = Record<string, string | number | boolean | null | undefined>;

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof HttpErrorResponse) {
    const body = err.error?.error;
    if (body?.code) {
      const details = Array.isArray(body.details) ? body.details : [];
      return new ApiError(err.status, body.code, body.message || 'Something went wrong', details);
    }
    if (err.status === 0) return new ApiError(0, 'NETWORK', 'Cannot reach the server. Check your connection.');
    return new ApiError(err.status, 'HTTP_' + err.status, err.message);
  }
  return new ApiError(0, 'UNKNOWN', err instanceof Error ? err.message : 'Something went wrong');
}

export function errorMessage(err: unknown): string {
  const e = toApiError(err);
  if (e.details.length) return e.details.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message)).join(' · ');
  return e.message;
}

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  readonly base = environment.apiUrl;

  private params(query?: Query): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === '') continue;
      params = params.set(key, String(value));
    }
    return params;
  }

  private async send<T>(request: Promise<Envelope<T>>): Promise<Envelope<T>> {
    try {
      return await request;
    } catch (err) {
      throw toApiError(err);
    }
  }

  async get<T>(path: string, query?: Query): Promise<T> {
    const res = await this.send(firstValueFrom(this.http.get<Envelope<T>>(this.base + path, { params: this.params(query) })));
    return res.data;
  }

  async page<T, M extends PageMeta = PageMeta>(path: string, query?: Query): Promise<Paged<T, M>> {
    const res = await this.send(firstValueFrom(this.http.get<Envelope<T[]>>(this.base + path, { params: this.params(query) })));
    return { items: res.data, meta: res.meta as M };
  }

  async post<T>(path: string, body: unknown = {}): Promise<T> {
    return (await this.send(firstValueFrom(this.http.post<Envelope<T>>(this.base + path, body)))).data;
  }

  async put<T>(path: string, body: unknown): Promise<T> {
    return (await this.send(firstValueFrom(this.http.put<Envelope<T>>(this.base + path, body)))).data;
  }

  async patch<T>(path: string, body: unknown): Promise<T> {
    return (await this.send(firstValueFrom(this.http.patch<Envelope<T>>(this.base + path, body)))).data;
  }

  async delete<T>(path: string): Promise<T> {
    return (await this.send(firstValueFrom(this.http.delete<Envelope<T>>(this.base + path)))).data;
  }
}
