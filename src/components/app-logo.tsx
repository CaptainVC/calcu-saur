import * as React from "react"

/** Brand mark — the same artwork as the favicon in index.html. */
export function AppLogo({ className }: { className?: string }) {
  const id = React.useId().replace(/:/g, "")
  const glyph = "M6 3h12M6 8h12M6 13l8.5 8M6 13h3M9 13c6.667 0 6.667-10 0-10"
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset=".5" stopColor="#14b8a6" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".38" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${id}g)`} />
      <path d="M15 2h34a13 13 0 0 1 13 13v13H2V15A13 13 0 0 1 15 2z" fill={`url(#${id}s)`} />
      <g transform="translate(6.8 7.6) scale(2.1)" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5">
        <path d={glyph} stroke="#064e3b" strokeOpacity=".28" transform="translate(.35 .5)" />
        <path d={glyph} stroke="#fff" />
      </g>
    </svg>
  )
}
