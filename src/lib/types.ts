export type PayoutMonth = 1 | 2 | 3

export type BonusTdsMode = "single" | "spread"

export interface TaxSlab {
  /** Upper limit of the slab; `null` marks the open-ended top slab. */
  upTo: number | null
  rate: number
}

export interface SurchargeBand {
  /** Surcharge applies when taxable income is strictly above this amount. */
  above: number
  rate: number
}

export interface TaxRules {
  standardDeduction: number
  cessPct: number
  rebateIncomeLimit: number
  rebateMax: number
  /** Section 80CCD(2) cap on employer NPS, as % of basic. */
  npsDeductionCapPct: number
  /** Section 17(2)(vii) limit on employer EPF + NPS contributions. */
  retirementPerqLimit: number
  slabs: TaxSlab[]
  surcharge: SurchargeBand[]
}

/** A salary structure in force from a month of the first financial year until the next change. */
export interface PayPeriod {
  /** Month index in the first FY: 0 = April … 11 = March. */
  fromMonth: number
  label: string
  /** Annual basic salary. */
  base: number
  hraPct: number
  employerNpsPct: number
  targetBonusPct: number
}

/**
 * How the bonus base for a CTC year is worked out:
 * - prorated: each month's base × that month's target %, averaged over the CTC year
 * - yearEnd: base and target % in force at the end of the CTC year, i.e. just before the hike
 * - custom: `bonusBase` × the year-end target %
 */
export type BonusBasis = "prorated" | "yearEnd" | "custom"

export interface CtcYearInputs {
  bonusBasis: BonusBasis
  /** Only used when `bonusBasis` is "custom". */
  bonusBase: number | null
  companyScore: number
  ratingFactor: number
  /** Hike that applies from the next CTC year's start. */
  hikePct: number
}

export interface ScenarioInputs {
  hikes: string
  ratings: string
  companyScores: string
  applyToNextYear: boolean
}

export interface RetirementInputs {
  /** EPF balance at the start of the first financial year (1 April). */
  epfOpening: number
  npsOpening: number
  epfRatePct: number
  npsReturnPct: number
  /** Route ₹1,250/month of the employer EPF share to the EPS pension scheme. */
  epsEnabled: boolean
  /** Hike assumed every year after the two modelled CTC years. */
  futureHikePct: number
  /** Number of financial years in the long-term projection, from the first FY. */
  projectionYears: number
}

export interface Inputs {
  startYear: number
  /** Salary history and current structure within the first FY, oldest first; the first starts in April. */
  payPeriods: PayPeriod[]
  employerPfPct: number
  employeePfPct: number
  gratuityPct: number
  ptMonthly: number
  ptFebruary: number
  hikeMonth: PayoutMonth
  bonusMonth: PayoutMonth
  bonusTdsMode: BonusTdsMode
  /** Include the Jan–Nov 2027 employee share contributions. */
  sharePlanEnabled: boolean
  /** Actual TDS from payslips per month (Apr … Mar) for each modelled FY; `null` = estimate. */
  tdsActuals: [(number | null)[], (number | null)[]]
  y1: CtcYearInputs
  y2: CtcYearInputs
  tax: TaxRules
  scenarios: ScenarioInputs
  retirement: RetirementInputs
}
