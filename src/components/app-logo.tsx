/** Brand mark — the same artwork as public/favicon.svg and the inline favicon in index.html. */
export function AppLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="#0f172a" />
      <g fill="none" strokeWidth="9" transform="rotate(-90 32 32)">
        <circle cx="32" cy="32" r="19" stroke="#34d399" strokeDasharray="71.6 119.4" />
        <circle cx="32" cy="32" r="19" stroke="#f472b6" strokeDasharray="28 119.4" strokeDashoffset="-73.6" />
        <circle cx="32" cy="32" r="19" stroke="#60a5fa" strokeDasharray="16 119.4" strokeDashoffset="-103.6" />
      </g>
      <g transform="translate(25.2 23.5) scale(.5)">
        <path
          d="M2 3h8c8 0 8 12 0 12H2L15 29M2 3h18M2 9h18"
          fill="none"
          stroke="#f8fafc"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  )
}
