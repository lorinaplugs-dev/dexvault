import Link from "next/link";

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 group" aria-label="DEXVAULT home">
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="dv-g" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop stopColor="#10f0a0" />
            <stop offset="1" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
        <path d="M20 2.5 35 8v11.5c0 8.6-6.1 15.3-15 18-8.9-2.7-15-9.4-15-18V8L20 2.5Z" stroke="url(#dv-g)" strokeWidth="2.2" fill="rgba(16,240,160,0.06)" />
        <rect x="13" y="14" width="14" height="12" rx="2.5" stroke="url(#dv-g)" strokeWidth="1.8" />
        <circle cx="20" cy="20" r="2.6" stroke="url(#dv-g)" strokeWidth="1.6" />
        <path d="M27 18.5h2.5v3H27" stroke="url(#dv-g)" strokeWidth="1.6" />
      </svg>
      <span className="text-lg font-bold tracking-[0.18em]">
        DEX<span className="text-gradient">VAULT</span>
      </span>
    </Link>
  );
}
