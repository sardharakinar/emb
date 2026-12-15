export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="9" fill="var(--color-primary)" />
      <path d="M10 24L24 10" stroke="var(--color-accent)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="22.4" cy="11.6" r="1.5" fill="none" stroke="var(--color-on-primary)" strokeWidth="1.2" />
      <path d="M9 25c4-7 9-3 13-10" stroke="color-mix(in srgb, var(--color-secondary) 60%, #fff)" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeDasharray="2 3" />
    </svg>
  );
}
