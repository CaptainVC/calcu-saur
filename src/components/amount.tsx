import { cn } from "cn"

import { inr, inrSigned } from "@/lib/format"

export type Tone = "positive" | "tax" | "deduction" | "bonus" | "muted" | "default"

const toneClass: Record<Tone, string> = {
  positive: "text-positive",
  tax: "text-tax",
  deduction: "text-deduction",
  bonus: "text-bonus",
  muted: "text-muted-foreground",
  default: "",
}

/** A rupee amount with tabular digits; `negate` renders a deduction as −₹x. */
export function Amount({
  value,
  tone = "default",
  negate,
  signed,
  className,
}: {
  value: number
  tone?: Tone
  negate?: boolean
  signed?: boolean
  className?: string
}) {
  const v = negate ? -value : value
  const isZero = Math.round(v) === 0
  return (
    <span className={cn("tabular-nums whitespace-nowrap", isZero ? "text-muted-foreground" : toneClass[tone], className)}>
      {signed ? inrSigned(v) : inr(isZero ? 0 : v)}
    </span>
  )
}
