const inrFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 })

/** ₹12,34,567 — rounds to the rupee, uses a true minus sign for negatives. */
export function inr(value: number): string {
  if (!Number.isFinite(value)) return "—"
  const rounded = Math.round(value)
  const sign = rounded < 0 ? "−" : ""
  return `${sign}₹${inrFormatter.format(Math.abs(rounded))}`
}

/** Signed amount for "change" columns: +₹1,000 / −₹1,000 / ₹0. */
export function inrSigned(value: number): string {
  const rounded = Math.round(value)
  return rounded > 0 ? `+${inr(rounded)}` : inr(rounded)
}

/** ₹11.8 L / ₹1.25 Cr / ₹75K — for hints and compact labels. */
export function inrShort(value: number): string {
  if (!Number.isFinite(value)) return "—"
  const abs = Math.abs(value)
  const sign = value < 0 ? "−" : ""
  const trim = (n: number, digits: number) =>
    n.toFixed(digits).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1")
  if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7, 2)} Cr`
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5, 2)} L`
  if (abs >= 1e3) return `${sign}₹${trim(abs / 1e3, 1)}K`
  return `${sign}₹${Math.round(abs)}`
}

export function pct(fraction: number, digits = 1): string {
  return Number.isFinite(fraction) ? `${(fraction * 100).toFixed(digits)}%` : "—"
}

export function pctSigned(fraction: number, digits = 1): string {
  if (!Number.isFinite(fraction)) return "—"
  const text = pct(fraction, digits)
  return fraction > 0 ? `+${text}` : text
}
