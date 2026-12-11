import { computeTax, type TaxBreakdown } from "./tax"
import type { CtcYearInputs, Inputs, PayoutMonth, PayPeriod } from "./types"

export const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
export const MONTH_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]

export const SHARE_PLAN = { monthlyContribution: 10000, start: "2027-01", end: "2027-11", credit: "Jan 2028" } as const

/** Position of a calendar month (1–12) inside an Apr–Mar financial year (0–11). */
export const fyIndex = (calendarMonth: number) => (calendarMonth + 8) % 12

/** Calendar month (1–12) and year for a position inside the FY that starts in `fyStartYear`. */
export function fyMonth(fyStartYear: number, index: number) {
  const month = ((index + 3) % 12) + 1
  const year = index >= 9 ? fyStartYear + 1 : fyStartYear
  return { month, year, label: `${MONTH_NAMES[month - 1]} ${year}` }
}

/** Label for an absolute month counted from April of the first FY (may be negative). */
export function absMonthLabel(startYear: number, abs: number) {
  const fy = Math.floor(abs / 12)
  return fyMonth(startYear + fy, abs - fy * 12).label
}

export const fyLabel = (startYear: number) => `FY ${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`
export const fyShort = (startYear: number) => `FY ${String(startYear % 100).padStart(2, "0")}-${String((startYear + 1) % 100).padStart(2, "0")}`

// ---------------------------------------------------------------------------
// Salary structure over time
// ---------------------------------------------------------------------------

/** Pay periods oldest first; the first one always starts in April. */
export function sortedPeriods(inputs: Pick<Inputs, "payPeriods">): PayPeriod[] {
  const sorted = [...inputs.payPeriods].sort((a, b) => a.fromMonth - b.fromMonth)
  if (sorted.length === 0) return [{ fromMonth: 0, label: "Salary", base: 0, hraPct: 0, employerNpsPct: 0, targetBonusPct: 0 }]
  return sorted.map((p, i) => (i === 0 ? { ...p, fromMonth: 0 } : p))
}

export const currentPeriod = (inputs: Inputs) => sortedPeriods(inputs).at(-1)!

/** Absolute month (0 = April of FY1) for today, or null outside the two modelled FYs. */
export function currentMonthIndex(inputs: Pick<Inputs, "startYear">, today = new Date()): number | null {
  const abs = (today.getFullYear() - inputs.startYear) * 12 + today.getMonth() - 3
  return abs >= 0 && abs < 24 ? abs : null
}

export interface MonthStructure {
  /** Annual basic salary in force this month. */
  base: number
  hraPct: number
  employerNpsPct: number
  targetBonusPct: number
  /** CTC year this month belongs to: 1 = first CTC year, 2 = the next, … */
  ctcYear: number
}

/**
 * Salary structure for an absolute month counted from April of the first FY
 * (0 = Apr of FY1, 12 = Apr of FY2, negative = before FY1).
 *
 * In FY1 the pay periods apply, with the first hike on top for periods that
 * started before it. After FY1 the latest period carries on, with the second
 * hike and then `futureHikePct` each later year.
 */
export function structureAt(inputs: Inputs, abs: number): MonthStructure {
  const k = fyIndex(inputs.hikeMonth)
  const periods = sortedPeriods(inputs)
  const last = periods.at(-1)!
  const h1 = 1 + inputs.y1.hikePct / 100
  const h2 = 1 + inputs.y2.hikePct / 100
  const g = 1 + inputs.retirement.futureHikePct / 100
  const ctcYear = Math.floor((abs - k) / 12) + 2

  if (abs < 12) {
    const p = [...periods].reverse().find((x) => x.fromMonth <= abs) ?? periods[0]
    const hiked = abs >= k && p.fromMonth < k
    return { base: p.base * (hiked ? h1 : 1), hraPct: p.hraPct, employerNpsPct: p.employerNpsPct, targetBonusPct: p.targetBonusPct, ctcYear }
  }
  const year2Base = last.base * (last.fromMonth < k ? h1 : 1)
  const base = ctcYear <= 2 ? year2Base : year2Base * h2 * Math.pow(g, ctcYear - 3)
  return { base, hraPct: last.hraPct, employerNpsPct: last.employerNpsPct, targetBonusPct: last.targetBonusPct, ctcYear }
}

/** Absolute months (see `structureAt`) that make up CTC year `n` (1-based). */
export function ctcYearMonths(inputs: Inputs, n: number): number[] {
  const start = fyIndex(inputs.hikeMonth) + 12 * (n - 2)
  return Array.from({ length: 12 }, (_, i) => start + i)
}

// ---------------------------------------------------------------------------
// Bonus
// ---------------------------------------------------------------------------

export interface BonusSegment {
  from: string
  to: string
  months: number
  base: number
  targetPct: number
}

export interface BonusResult {
  /** Bonus at company score 1 × rating 1. */
  target: number
  amount: number
  segments: BonusSegment[]
  /** Base the bonus is effectively calculated on (target ÷ year-end target %). */
  effectiveBase: number
}

function bonusFor(inputs: Inputs, year: CtcYearInputs, n: number): BonusResult {
  const months = ctcYearMonths(inputs, n)
  const structures = months.map((a) => structureAt(inputs, a))
  const end = structures.at(-1)!
  let target: number
  if (year.bonusBasis === "custom" && year.bonusBase !== null) target = (year.bonusBase * end.targetBonusPct) / 100
  else if (year.bonusBasis === "yearEnd") target = (end.base * end.targetBonusPct) / 100
  else target = structures.reduce((acc, s) => acc + (s.base * s.targetBonusPct) / 100 / 12, 0)

  const segments: BonusSegment[] = []
  structures.forEach((s, i) => {
    const prev = segments.at(-1)
    const label = absMonthLabel(inputs.startYear, months[i])
    if (prev && prev.base === s.base && prev.targetPct === s.targetBonusPct) {
      prev.to = label
      prev.months++
    } else segments.push({ from: label, to: label, months: 1, base: s.base, targetPct: s.targetBonusPct })
  })

  return {
    target,
    amount: target * year.companyScore * year.ratingFactor,
    segments,
    effectiveBase: end.targetBonusPct > 0 ? target / (end.targetBonusPct / 100) : 0,
  }
}

// ---------------------------------------------------------------------------
// Financial year payroll
// ---------------------------------------------------------------------------

export interface MonthRow {
  index: number
  label: string
  isHikeMonth: boolean
  isBonusMonth: boolean
  afterHike: boolean
  /** Name of the pay change that starts this month, if any. */
  payChange: string | null
  hraPct: number
  employerNpsPct: number
  base: number
  hra: number
  bonus: number
  gross: number
  employeePf: number
  employerPf: number
  employerNps: number
  professionalTax: number
  shareContribution: number
  salaryTds: number
  bonusTds: number
  /** TDS for this month comes from a payslip rather than the estimate. */
  tdsActual: boolean
  /** What the payroll estimate would have been (shown as the input placeholder). */
  tdsEstimate: number
  net: number
}

export interface FyResult {
  index: number
  startYear: number
  label: string
  shortLabel: string
  /** Months before the hike month in this FY. */
  monthsBeforeHike: number
  bonus: number
  basic: number
  hra: number
  salaryCash: number
  employerNps: number
  employerPf: number
  npsDeduction: number
  retirementExcess: number
  grossIncome: number
  standardDeduction: number
  taxableWithoutBonus: number
  taxableIncome: number
  taxWithoutBonus: number
  tax: TaxBreakdown
  taxTotal: number
  bonusTax: number
  employeePf: number
  professionalTax: number
  shareContribution: number
  months: MonthRow[]
  actualTdsMonths: number
  totalTds: number
  /** Positive = you owe at ITR filing, negative = refund. */
  balanceAtFiling: number
  netFromPayroll: number
  takeHome: number
  effectiveRate: number
}

export interface CtcResult {
  label: string
  base: number
  hraPct: number
  hra: number
  employerNps: number
  bonus: number
  gross: number
  employerPf: number
  gratuity: number
  ctc: number
  targetBonus: number
  ctcAtTarget: number
}

export interface Model {
  /** Base pay: current role, CTC year 2 (after hike 1), and after hike 2. */
  bases: [number, number, number]
  bonuses: [number, number]
  bonusDetails: [BonusResult, BonusResult]
  fy: [FyResult, FyResult]
  ctc: [CtcResult, CtcResult]
}

const rate = (pct: number) => pct / 100

interface SalarySums {
  basic: number
  hra: number
  nps: number
  erPf: number
  npsDed: number
}

const addSums = (a: SalarySums, b: SalarySums, times = 1): SalarySums => ({
  basic: a.basic + b.basic * times,
  hra: a.hra + b.hra * times,
  nps: a.nps + b.nps * times,
  erPf: a.erPf + b.erPf * times,
  npsDed: a.npsDed + b.npsDed * times,
})
const ZERO: SalarySums = { basic: 0, hra: 0, nps: 0, erPf: 0, npsDed: 0 }

function taxableFor(inputs: Inputs, s: SalarySums, bonus = 0) {
  const retirementExcess = Math.max(0, s.nps + s.erPf - inputs.tax.retirementPerqLimit)
  const grossIncome = s.basic + s.hra + s.nps + retirementExcess
  return {
    retirementExcess,
    grossIncome,
    taxable: Math.max(0, grossIncome + bonus - inputs.tax.standardDeduction - s.npsDed),
  }
}

function buildFy(inputs: Inputs, fyIdx: number, bonus: number, actuals: (number | null)[]): FyResult {
  const startYear = inputs.startYear + fyIdx
  const k = fyIndex(inputs.hikeMonth)
  const bonusIdx = fyIndex(inputs.bonusMonth)
  const febIdx = fyIndex(2)
  const periods = sortedPeriods(inputs)

  const parts = Array.from({ length: 12 }, (_, i) => {
    const s = structureAt(inputs, fyIdx * 12 + i)
    const basic = s.base / 12
    const nps = basic * rate(s.employerNpsPct)
    const sums: SalarySums = {
      basic,
      hra: basic * rate(s.hraPct),
      nps,
      erPf: basic * rate(inputs.employerPfPct),
      npsDed: Math.min(nps, basic * rate(inputs.tax.npsDeductionCapPct)),
    }
    return { s, sums }
  })
  const annual = parts.reduce((acc, p) => addSums(acc, p.sums), ZERO)

  const withoutBonus = taxableFor(inputs, annual)
  const withBonus = taxableFor(inputs, annual, bonus)
  const taxWithoutBonus = computeTax(withoutBonus.taxable, inputs.tax).total
  const tax = computeTax(withBonus.taxable, inputs.tax)
  const bonusTax = tax.total - taxWithoutBonus
  const bonusTdsMonths = inputs.bonusTdsMode === "spread" ? 12 - bonusIdx : 1

  // Payroll TDS: each month re-project the year as "paid so far + this month's
  // salary for the rest of the year" and spread the unpaid tax over the months left.
  let soFar = ZERO
  let salaryTdsSoFar = 0
  const months: MonthRow[] = parts.map(({ s, sums }, i) => {
    const projected = addSums(soFar, sums, 12 - i)
    const projectedTax = computeTax(taxableFor(inputs, projected).taxable, inputs.tax).total
    const estimate = Math.max(0, (projectedTax - salaryTdsSoFar) / (12 - i))
    let bonusTds = i >= bonusIdx && i < bonusIdx + bonusTdsMonths ? bonusTax / bonusTdsMonths : 0
    const actual = actuals[i] ?? null
    let salaryTds = estimate
    if (actual !== null) {
      bonusTds = Math.min(bonusTds, actual)
      salaryTds = actual - bonusTds
    }
    salaryTdsSoFar += salaryTds
    soFar = addSums(soFar, sums)

    const monthBonus = i === bonusIdx ? bonus : 0
    const gross = sums.basic + sums.hra + monthBonus
    const employeePf = sums.basic * rate(inputs.employeePfPct)
    const professionalTax = i === febIdx ? inputs.ptFebruary : inputs.ptMonthly
    const date = fyMonth(startYear, i)
    const calendarMonth = `${date.year}-${String(date.month).padStart(2, "0")}`
    const shareContribution = inputs.sharePlanEnabled && calendarMonth >= SHARE_PLAN.start && calendarMonth <= SHARE_PLAN.end
      ? SHARE_PLAN.monthlyContribution
      : 0
    const change = fyIdx === 0 && i > 0 ? periods.find((p) => p.fromMonth === i) : undefined
    return {
      index: i,
      label: fyMonth(startYear, i).label,
      isHikeMonth: i === k,
      isBonusMonth: i === bonusIdx,
      afterHike: i >= k,
      payChange: change ? change.label || "Pay change" : null,
      hraPct: s.hraPct,
      employerNpsPct: s.employerNpsPct,
      base: sums.basic,
      hra: sums.hra,
      bonus: monthBonus,
      gross,
      employeePf,
      employerPf: sums.erPf,
      employerNps: sums.nps,
      professionalTax,
      shareContribution,
      salaryTds,
      bonusTds,
      tdsActual: actual !== null,
      tdsEstimate: estimate + (i >= bonusIdx && i < bonusIdx + bonusTdsMonths ? bonusTax / bonusTdsMonths : 0),
      net: gross - employeePf - professionalTax - shareContribution - salaryTds - bonusTds,
    }
  })

  const sum = (key: keyof MonthRow) => months.reduce((acc, m) => acc + (m[key] as number), 0)
  const totalTds = sum("salaryTds") + sum("bonusTds")
  const employeePf = sum("employeePf")
  const professionalTax = sum("professionalTax")
  const shareContribution = sum("shareContribution")
  const salaryCash = annual.basic + annual.hra
  const takeHome = salaryCash + bonus - employeePf - professionalTax - shareContribution - tax.total
  const grossIncome = withoutBonus.grossIncome + bonus

  return {
    index: fyIdx,
    startYear,
    label: fyLabel(startYear),
    shortLabel: fyShort(startYear),
    monthsBeforeHike: k,
    bonus,
    basic: annual.basic,
    hra: annual.hra,
    salaryCash,
    employerNps: annual.nps,
    employerPf: annual.erPf,
    npsDeduction: annual.npsDed,
    retirementExcess: withoutBonus.retirementExcess,
    grossIncome,
    standardDeduction: inputs.tax.standardDeduction,
    taxableWithoutBonus: withoutBonus.taxable,
    taxableIncome: withBonus.taxable,
    taxWithoutBonus,
    tax,
    taxTotal: tax.total,
    bonusTax,
    employeePf,
    professionalTax,
    shareContribution,
    months,
    actualTdsMonths: months.filter((m) => m.tdsActual).length,
    totalTds,
    balanceAtFiling: tax.total - totalTds,
    netFromPayroll: sum("net"),
    takeHome,
    effectiveRate: grossIncome > 0 ? tax.total / grossIncome : 0,
  }
}

function buildCtc(inputs: Inputs, label: string, s: MonthStructure, bonus: number): CtcResult {
  const hra = s.base * rate(s.hraPct)
  const employerNps = s.base * rate(s.employerNpsPct)
  const employerPf = s.base * rate(inputs.employerPfPct)
  const gratuity = s.base * rate(inputs.gratuityPct)
  const gross = s.base + hra + employerNps + bonus
  const ctc = gross + employerPf + gratuity
  const targetBonus = s.base * rate(s.targetBonusPct)
  return { label, base: s.base, hraPct: s.hraPct, hra, employerNps, bonus, gross, employerPf, gratuity, ctc, targetBonus, ctcAtTarget: ctc - bonus + targetBonus }
}

export function buildModel(inputs: Inputs): Model {
  const y = inputs.startYear
  const k = fyIndex(inputs.hikeMonth)
  const b1 = bonusFor(inputs, inputs.y1, 1)
  const b2 = bonusFor(inputs, inputs.y2, 2)
  // CTC is shown annualised at the structure in force at the end of each CTC year.
  const end1 = structureAt(inputs, k - 1)
  const end2 = structureAt(inputs, k + 11)

  return {
    bases: [currentPeriod(inputs).base, end2.base, structureAt(inputs, k + 12).base],
    bonuses: [b1.amount, b2.amount],
    bonusDetails: [b1, b2],
    fy: [buildFy(inputs, 0, b1.amount, inputs.tdsActuals[0]), buildFy(inputs, 1, b2.amount, inputs.tdsActuals[1])],
    ctc: [buildCtc(inputs, `CTC ${y}`, end1, b1.amount), buildCtc(inputs, `CTC ${y + 1}`, end2, b2.amount)],
  }
}

/** Human labels that depend on the timeline settings. */
export function timelineLabels(inputs: Inputs) {
  const y = inputs.startYear
  const m = (month: PayoutMonth, year: number) => `${MONTH_NAMES[month - 1]} ${year}`
  const prevMonth = inputs.hikeMonth === 1 ? 12 : inputs.hikeMonth - 1
  const ctcSpan = (year: number) =>
    `${m(inputs.hikeMonth, year)} – ${MONTH_NAMES[prevMonth - 1]} ${inputs.hikeMonth === 1 ? year : year + 1}`
  return {
    ctcMonths: `${MONTH_NAMES[inputs.hikeMonth - 1]}–${MONTH_NAMES[prevMonth - 1]}`,
    ctc1: `CTC ${y}`,
    ctc2: `CTC ${y + 1}`,
    ctc1Span: ctcSpan(y),
    ctc2Span: ctcSpan(y + 1),
    bonus1Paid: m(inputs.bonusMonth, y + 1),
    bonus2Paid: m(inputs.bonusMonth, y + 2),
    hike1From: m(inputs.hikeMonth, y + 1),
    hike2From: m(inputs.hikeMonth, y + 2),
    fy1: fyLabel(y),
    fy2: fyLabel(y + 1),
    fy1Short: fyShort(y),
    fy2Short: fyShort(y + 1),
  }
}
