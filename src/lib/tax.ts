import type { SurchargeBand, TaxRules, TaxSlab } from "./types"

export interface SlabRow {
  from: number
  to: number | null
  rate: number
  /** Portion of income that falls in this slab. */
  amount: number
  tax: number
}

export interface TaxBreakdown {
  income: number
  slabRows: SlabRow[]
  slabTax: number
  rebate: number
  taxAfterRebate: number
  surchargeRate: number
  surcharge: number
  cess: number
  total: number
  /** Rate applied to the next rupee of income, before cess. */
  marginalSlabRate: number
}

/** Ascending by limit, with exactly one open-ended slab at the end. */
export function normaliseSlabs(slabs: TaxSlab[]): TaxSlab[] {
  const bounded = slabs
    .filter((s) => s.upTo !== null && Number.isFinite(s.upTo))
    .sort((a, b) => (a.upTo as number) - (b.upTo as number))
  const top = slabs.find((s) => s.upTo === null) ?? { upTo: null, rate: 0 }
  return [...bounded, { upTo: null, rate: top.rate }]
}

export function validateSlabs(slabs: TaxSlab[]): string[] {
  const problems: string[] = []
  let prev = 0
  slabs.forEach((s, i) => {
    if (s.rate < 0 || s.rate > 100) problems.push(`Slab ${i + 1}: rate must be between 0% and 100%.`)
    if (s.upTo === null) {
      if (i !== slabs.length - 1) problems.push(`Only the last slab can be open-ended.`)
      return
    }
    if (s.upTo <= prev) problems.push(`Slab ${i + 1}: limits must increase from one slab to the next.`)
    prev = s.upTo
  })
  return problems
}

function slabBreakdown(income: number, slabs: TaxSlab[]): { rows: SlabRow[]; tax: number; marginal: number } {
  const rows: SlabRow[] = []
  let prev = 0
  let tax = 0
  let marginal = 0
  for (const slab of slabs) {
    const limit = slab.upTo ?? Infinity
    const amount = Math.max(0, Math.min(income, limit) - prev)
    const slabTax = (amount * slab.rate) / 100
    rows.push({ from: prev, to: slab.upTo, rate: slab.rate, amount, tax: slabTax })
    if (income > prev) marginal = slab.rate
    tax += slabTax
    prev = limit
  }
  return { rows, tax, marginal }
}

function taxAfterRebate(income: number, slabTax: number, rules: TaxRules): number {
  if (income <= rules.rebateIncomeLimit) return Math.max(0, slabTax - rules.rebateMax)
  // Marginal relief: tax may not exceed the income earned above the rebate limit.
  return Math.min(slabTax, income - rules.rebateIncomeLimit)
}

function surchargeBand(income: number, bands: SurchargeBand[]): { rate: number; threshold: number; lowerRate: number } {
  const sorted = [...bands].sort((a, b) => a.above - b.above)
  let rate = 0
  let threshold = 0
  let lowerRate = 0
  for (const band of sorted) {
    if (income > band.above) {
      lowerRate = rate
      rate = band.rate
      threshold = band.above
    }
  }
  return { rate, threshold, lowerRate }
}

/**
 * Income tax under India's new regime on already-reduced taxable income:
 * slab tax → 87A rebate (with marginal relief) → surcharge (with marginal relief) → cess.
 */
export function computeTax(income: number, rules: TaxRules): TaxBreakdown {
  const slabs = normaliseSlabs(rules.slabs)
  const taxable = Math.max(0, income)
  const { rows, tax: slabTax, marginal } = slabBreakdown(taxable, slabs)
  const afterRebate = taxAfterRebate(taxable, slabTax, rules)
  const rebate = slabTax - afterRebate

  const { rate, threshold, lowerRate } = surchargeBand(taxable, rules.surcharge)
  let surcharge = (afterRebate * rate) / 100
  if (rate > 0) {
    // Marginal relief: the extra tax + surcharge from crossing a threshold
    // may not exceed the income earned above that threshold.
    const atThreshold = taxAfterRebate(threshold, slabBreakdown(threshold, slabs).tax, rules)
    const cap = atThreshold * (1 + lowerRate / 100) + (taxable - threshold)
    surcharge = Math.max(0, Math.min(surcharge, cap - afterRebate))
  }

  const cess = ((afterRebate + surcharge) * rules.cessPct) / 100
  return {
    income: taxable,
    slabRows: rows,
    slabTax,
    rebate,
    taxAfterRebate: afterRebate,
    surchargeRate: rate,
    surcharge,
    cess,
    total: afterRebate + surcharge + cess,
    marginalSlabRate: marginal,
  }
}

export const taxOn = (income: number, rules: TaxRules) => computeTax(income, rules).total
