const FALLBACK = 'http://localhost:4000/api/v1';

export const publicApiUrl = (process.env.NEXT_PUBLIC_API_URL || FALLBACK).replace(/\/$/, '');

export const serverApiUrl = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || FALLBACK).replace(/\/$/, '');

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

export const siteName = process.env.NEXT_PUBLIC_SITE_NAME || 'Embroidery Jobs';
