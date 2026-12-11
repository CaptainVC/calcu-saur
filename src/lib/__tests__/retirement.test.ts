import { describe, expect, it } from "vitest"

import { DEFAULT_INPUTS, DEFAULT_PAY_PERIODS } from "../defaults"
import { buildModel, structureAt } from "../payroll"
import { buildRetirement } from "../retirement"
import { sanitise } from "../storage"
import type { Inputs } from "../types"

const close = (a: number, b: number, tol = 0.01) => expect(Math.abs(a - b)).toBeLessThan(tol)
const NEW = DEFAULT_PAY_PERIODS[2].base
const withRet = (patch: Partial<Inputs["retirement"]>, rest: Partial<Inputs> = {}): Inputs => ({
  ...DEFAULT_INPUTS,
  ...rest,
  retirement: { ...DEFAULT_INPUTS.retirement, ...patch },
})

describe("EPF & NPS accumulation", () => {
  it("uses the same contributions as the payroll model for the two modelled years", () => {
    const m = buildModel(DEFAULT_INPUTS)
    const r = buildRetirement(DEFAULT_INPUTS)
    const payroll = m.fy.flatMap((f) => f.months)
    payroll.forEach((p, i) => {
      close(r.months[i].basic, p.base)
      close(r.months[i].employeeEpf, p.employeePf)
    })
    close(r.years[0].employerNps, m.fy[0].employerNps)
    close(r.years[1].employerNps, m.fy[1].employerNps)
    close(r.years[0].employerEpf, m.fy[0].employerPf)
  })

  it("credits EPF interest once a year on monthly balances (no contributions → annual compounding)", () => {
    const inputs = withRet({ epfOpening: 100000, epfRatePct: 12, projectionYears: 2 }, { employeePfPct: 0, employerPfPct: 0 })
    const r = buildRetirement(inputs)
    close(r.months[0].epfInterest, 1000)
    close(r.years[0].epfClosing, 112000)
    close(r.years[1].epfClosing, 125440)
    expect(r.months.filter((m) => m.interestCredited)).toHaveLength(2)
  })

  it("compounds NPS at the expected annual return", () => {
    const inputs = withRet(
      { npsOpening: 100000, npsReturnPct: 10, projectionYears: 3 },
      { payPeriods: DEFAULT_INPUTS.payPeriods.map((p) => ({ ...p, employerNpsPct: 0 })) }
    )
    const r = buildRetirement(inputs)
    close(r.years[0].npsClosing, 110000)
    close(r.years[2].npsClosing, 133100)
  })

  it("closing balance = opening + contributions + growth", () => {
    const inputs = withRet({ epfOpening: 350000, npsOpening: 120000, projectionYears: 15 })
    const r = buildRetirement(inputs)
    const last = r.years.at(-1)!
    close(last.total, 350000 + 120000 + last.contributedToDate + last.growthToDate, 1)
    for (const y of r.years) expect(y.epfClosing).toBeGreaterThan(0)
  })

  it("ignores an old saved EPS setting and credits the full employer contribution to EPF", () => {
    const saved = sanitise({ ...DEFAULT_INPUTS, retirement: { ...DEFAULT_INPUTS.retirement, epsEnabled: true } })
    const result = buildRetirement(saved)
    expect(saved.retirement).not.toHaveProperty("epsEnabled")
    close(result.months[0].employerEpf, result.months[0].basic * saved.employerPfPct / 100)
    close(result.years[0].employerEpf, buildModel(saved).fy[0].employerPf)
  })

  it("follows the pay history: no NPS in April, new role from November", () => {
    const r = buildRetirement(DEFAULT_INPUTS)
    expect(r.months[0].employerNps).toBe(0)
    close(r.months[1].employerNps, (DEFAULT_PAY_PERIODS[0].base / 12) * 0.14)
    close(r.months[7].employeeEpf, (NEW / 12) * 0.12)
  })

  it("applies future hikes after the two modelled CTC years", () => {
    const inputs = withRet({ futureHikePct: 10 })
    const feb = 10
    close(structureAt(inputs, 12 + feb).base, NEW * 1.08 * 1.08)
    close(structureAt(inputs, 24 + feb).base, NEW * 1.08 * 1.08 * 1.1)
    close(structureAt(inputs, 36 + feb).base, NEW * 1.08 * 1.08 * 1.1 * 1.1)
    const r = buildRetirement({ ...inputs, retirement: { ...inputs.retirement, projectionYears: 4 } })
    close(r.months[24 + feb].basic, (NEW * 1.08 * 1.08 * 1.1) / 12)
  })
})
