/**
 * The site's line icons: one colour (inherits the text colour), 1.75px strokes,
 * so they look the same on every device – unlike emoji.
 */
const PATHS = {
  // Próbatétel: a sheet with lines
  test: (
    <>
      <path d="M9 3h6a1 1 0 0 1 1 1v1H8V4a1 1 0 0 1 1-1Z" />
      <path d="M8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2" />
      <path d="M9 11h6M9 15h4" />
    </>
  ),
  // Hibajelző: a target
  target: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="0.5" fill="currentColor" />
    </>
  ),
  // Megoldóvideó: play in a frame
  video: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m10 9 5 3-5 3V9Z" />
    </>
  ),
  pencil: (
    <>
      <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Z" />
      <path d="m14.5 7.5 3 3" />
    </>
  ),
  // Kvíz: a ticked circle
  check: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.5 12.5 2.5 2.5 5-5.5" />
    </>
  ),
  // Vegyes gyakorlás: shuffle arrows
  shuffle: (
    <>
      <path d="M3 7h3c4 0 6 10 10 10h5" />
      <path d="M3 17h3c1.6 0 2.8-1.3 3.9-3M13.4 10C14.4 8.3 15.4 7 17 7h4" />
      <path d="m18 4 3 3-3 3M18 14l3 3-3 3" />
    </>
  ),
  // Segédanyagok: an open book
  book: (
    <>
      <path d="M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2Z" />
      <path d="M12 6.5v13" />
    </>
  ),
  // Képletek: square root sign
  formula: (
    <>
      <path d="M3 13h3l3 6 4-14h8" />
      <path d="m14.5 10 5 5M19.5 10l-5 5" />
    </>
  ),
  // Eredmények: a rising bar chart
  chart: (
    <>
      <path d="M4 20h16" />
      <path d="M7 16v-4M12 16V8M17 16V5" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 24, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`shrink-0 ${className}`}
    >
      {PATHS[name]}
    </svg>
  );
}

/** An icon on a soft teal tile – used for feature cards and highlighted links. */
export function IconTile({ name, size = "md", onTint = false }: { name: IconName; size?: "sm" | "md"; onTint?: boolean }) {
  const box = size === "sm" ? "h-8 w-8 rounded-lg" : "h-12 w-12 rounded-xl";
  // On an already teal-tinted surface the tile is white, so it still stands out.
  return (
    <span className={`inline-flex shrink-0 items-center justify-center text-teal-700 ${onTint ? "bg-white shadow-sm" : "bg-teal-50"} ${box}`}>
      <Icon name={name} size={size === "sm" ? 18 : 24} />
    </span>
  );
}
