export function PrismEmblem({ small = false }: { small?: boolean }) {
  if (small) return (
    <svg width="26" height="26" viewBox="0 0 30 30" fill="none" aria-hidden="true">
      <path d="m15 3 11 20H4L15 3Z" stroke="currentColor" strokeWidth="1.25" />
      <path d="M2 17h12l10-5m-10 5 13 1" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );

  return (
    <svg viewBox="0 0 480 480" fill="none" aria-hidden="true">
      <defs>
        <pattern id="emblem-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M0 24V0h24" stroke="#293b49" strokeWidth=".8" />
        </pattern>
        <radialGradient id="emblem-grid-fade" gradientUnits="userSpaceOnUse" cx="240" cy="240" r="246">
          <stop offset=".2" stopColor="white" />
          <stop offset="1" stopColor="black" />
        </radialGradient>
        <mask id="emblem-grid-mask"><rect width="480" height="480" fill="url(#emblem-grid-fade)" /></mask>
        <linearGradient id="emblem-glass" x1="180" y1="147" x2="320" y2="322" gradientUnits="userSpaceOnUse">
          <stop stopColor="#243d48" />
          <stop offset="1" stopColor="#14212d" />
        </linearGradient>
      </defs>
      <rect width="480" height="480" fill="url(#emblem-grid)" mask="url(#emblem-grid-mask)" />
      <path d="M24 56V24h32m368 0h32v32m0 368v32h-32m-368 0H24v-32" stroke="#425566" />
      <circle cx="240" cy="240" r="173" stroke="#2b3e4b" />
      <circle cx="240" cy="240" r="151" stroke="#364956" strokeDasharray="1 6" />
      <path d="M240 44v35m0 322v35M44 240h35m322 0h35" stroke="#465d6b" />
      <path d="M240 125 342 306H138L240 125Z" fill="url(#emblem-glass)" stroke="#91b9c0" strokeWidth="1.4" />
      <path d="M240 125v138l102 43m-102-43-102 43" stroke="#527681" />
      <path d="M36 258h206" stroke="#bceeea" strokeWidth="7" opacity=".075" />
      <path d="M242 258 432 179" stroke="#8fe6e1" strokeWidth="7" opacity=".075" />
      <path d="m242 258 190 15" stroke="#e6b96d" strokeWidth="7" opacity=".075" />
      <path d="M36 258h206" stroke="#d5f0ef" strokeWidth="2" />
      <path d="M242 258 432 179" stroke="#8fe6e1" strokeWidth="1.7" />
      <path d="m242 258 190 15" stroke="#e6b96d" strokeWidth="1.7" />
      <circle cx="36" cy="258" r="4" fill="#d5f0ef" />
      <circle cx="242" cy="258" r="4" fill="#e8edf2" />
      <circle cx="432" cy="179" r="5" fill="#14212d" stroke="#8fe6e1" />
      <circle cx="432" cy="273" r="5" fill="#14212d" stroke="#e6b96d" />
    </svg>
  );
}
