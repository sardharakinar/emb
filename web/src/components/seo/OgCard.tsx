import { brand } from '@/lib/brand';

export const ogSize = { width: 1200, height: 630 };

export function BrandMark({ size = 96, background = brand.primary }: { size?: number; background?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34">
      <rect width="34" height="34" rx="9" fill={background} />
      <path d="M10 24L24 10" stroke={brand.accent} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="22.4" cy="11.6" r="1.5" fill="none" stroke={brand.textInverse} strokeWidth="1.2" />
      <path d="M9 25c4-7 9-3 13-10" stroke={brand.textInverseMuted} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeDasharray="2 3" />
    </svg>
  );
}

export function OgCard({ site, eyebrow, title, lines = [], footer }: { site: string; eyebrow?: string; title: string; lines?: string[]; footer?: string }) {
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: brand.primary, color: brand.textInverse, padding: '64px 72px', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        <BrandMark background={brand.secondary} />
        <div style={{ fontSize: 40, fontWeight: 700 }}>{site}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {eyebrow ? <div style={{ fontSize: 30, color: brand.accent, fontWeight: 700 }}>{eyebrow}</div> : null}
        <div style={{ fontSize: title.length > 48 ? 56 : 68, fontWeight: 800, lineHeight: 1.1, maxWidth: 1050 }}>{title}</div>
        {lines.map((line) => (
          <div key={line} style={{ fontSize: 34, color: brand.textInverseMuted }}>{line}</div>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ width: 64, height: 8, borderRadius: 4, background: brand.accent }} />
        <div style={{ fontSize: 28, color: brand.textInverseMuted }}>{footer ?? ''}</div>
      </div>
    </div>
  );
}

export function latinOnly(value: string | null | undefined) {
  return !!value && /^[\x20-\x7E–—₹]+$/.test(value);
}
