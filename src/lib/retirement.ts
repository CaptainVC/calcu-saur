import { fyLabel, fyMonth, fyShort, structureAt } from "./payroll"
import type { Inputs } from "./types"

/** Statutory EPS cap: 8.33% of wages capped at ₹15,000 = ₹1,250 a month. */
const EPS_WAGE_CEILING = 15000
const EPS_RATE = 8.33
const EPS_MAX = 1250
/** Interest on employee EPF contributions above this per FY is taxable (Section 10(12)). */
export const EPF_TAX_FREE_CONTRIBUTION = 250000

export interface RetirementMonth {
  label: string
  fyIndex: number
  basic: number
  employeeEpf: number
  employerEpf: number
  eps: number
  epfInterest: number
  /** True when the year's accrued interest is credited to the passbook (March). */
  interestCredited: boolean
  epfBalance: number
  employerNps: number
  npsGrowth: number
  npsBalance: number
}

export interface RetirementYear {
  startYear: number
  label: string
  shortLabel: string
  basic: number
  employeeEpf: number
  employerEpf: number
  eps: number
  epfInterest: number
  epfClosing: number
  employerNps: number
  npsGrowth: number
  npsClosing: number
  total: number
  /** Running totals since the first FY, for "what you put in vs what it earned". */
  contributedToDate: number
  growthToDate: number
}

export interface RetirementResult {
  months: RetirementMonth[]
  years: RetirementYear[]
  epfOpening: number
  npsOpening: number
}

export function buildRetirement(inputs: Inputs): RetirementResult {
  const r = inputs.retirement
  const years = Math.max(2, r.projectionYears)
  const epfMonthlyRate = r.epfRatePct / 100 / 12
  const npsMonthlyGrowth = Math.pow(1 + r.npsReturnPct / 100, 1 / 12) - 1

  let epfPrincipal = r.epfOpening
  let epfAccrued = 0
  let nps = r.npsOpening
  let contributedToDate = 0
  let growthToDate = 0
  const months: RetirementMonth[] = []
  const yearsOut: RetirementYear[] = []

  for (let y = 0; y < years; y++) {
    const startYear = inputs.startYear + y
    const year: RetirementYear = {
      startYear,
      label: fyLabel(startYear),
      shortLabel: fyShort(startYear),
      basic: 0,
      employeeEpf: 0,
      employerEpf: 0,
      eps: 0,
      epfInterest: 0,
      epfClosing: 0,
      employerNps: 0,
      npsGrowth: 0,
      npsClosing: 0,
      total: 0,
      contributedToDate: 0,
      growthToDate: 0,
    }
    for (let i = 0; i < 12; i++) {
      const structure = structureAt(inputs, y * 12 + i)
      const basic = structure.base / 12
      const employeeEpf = (basic * inputs.employeePfPct) / 100
      const employerTotal = (basic * inputs.employerPfPct) / 100
      const eps = r.epsEnabled
        ? Math.min(EPS_MAX, Math.round((Math.min(basic, EPS_WAGE_CEILING) * EPS_RATE) / 100), employerTotal)
        : 0
      const employerEpf = employerTotal - eps
      const employerNps = (basic * structure.employerNpsPct) / 100

      // EPFO: interest on each month's opening balance, credited once at the end of March.
      const epfInterest = epfPrincipal * epfMonthlyRate
      epfAccrued += epfInterest
      epfPrincipal += employeeEpf + employerEpf
      const credited = i === 11
      if (credited) {
        epfPrincipal += epfAccrued
        epfAccrued = 0
      }

      const npsGrowth = nps * npsMonthlyGrowth
      nps += npsGrowth + employerNps

      contributedToDate += employeeEpf + employerEpf + employerNps
      growthToDate += epfInterest + npsGrowth

      months.push({
        label: fyMonth(startYear, i).label,
        fyIndex: y,
        basic,
        employeeEpf,
        employerEpf,
        eps,
        epfInterest,
        interestCredited: credited,
        epfBalance: epfPrincipal + epfAccrued,
        employerNps,
        npsGrowth,
        npsBalance: nps,
      })
      year.basic += basic
      year.employeeEpf += employeeEpf
      year.employerEpf += employerEpf
      year.eps += eps
      year.epfInterest += epfInterest
      year.employerNps += employerNps
      year.npsGrowth += npsGrowth
    }
    year.epfClosing = epfPrincipal
    year.npsClosing = nps
    year.total = epfPrincipal + nps
    year.contributedToDate = contributedToDate
    year.growthToDate = growthToDate
    yearsOut.push(year)
  }

  return { months, years: yearsOut, epfOpening: r.epfOpening, npsOpening: r.npsOpening }
}
