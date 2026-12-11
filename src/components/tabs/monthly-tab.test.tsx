import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"

import { MonthlyTab } from "./monthly-tab"
import type { InputsApi } from "@/hooks/use-inputs"
import { DEFAULT_INPUTS } from "@/lib/defaults"
import { inr } from "@/lib/format"
import { buildModel } from "@/lib/payroll"

const api: InputsApi = {
  inputs: DEFAULT_INPUTS,
  set: vi.fn(),
  setYear: vi.fn(),
  setTax: vi.fn(),
  setScenarios: vi.fn(),
  setRetirement: vi.fn(),
  reset: vi.fn(),
  migrated: false,
  dismissMigrated: vi.fn(),
}

afterEach(() => vi.useRealTimers())

describe("monthly payslip NPS column", () => {
  it.each([0, 1])("shows the employer contribution for every month and total in FY %i", (fyIndex) => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(DEFAULT_INPUTS.startYear + fyIndex, 4, 1))
    const model = buildModel(DEFAULT_INPUTS)
    const fy = model.fy[fyIndex]
    const html = renderToStaticMarkup(<MonthlyTab api={api} model={model} />)
    const table = html.match(/<table\b[\s\S]*?<\/table>/)?.[0]
    expect(table).toBeDefined()
    const rows = [...table!.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)]
      .map((row) => [...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/g)]
        .map((cell) => cell[1].replace(/<[^>]*>/g, "")))
    const npsColumn = rows[0].indexOf("Employer NPS")
    const grossColumn = rows[0].indexOf("Gross")
    const netColumn = rows[0].indexOf("Net in-hand")
    const shareColumn = rows[0].indexOf("Shares")
    expect(npsColumn).toBeGreaterThan(-1)
    expect(shareColumn).toBeGreaterThan(-1)
    expect(rows).toHaveLength(14)
    fy.months.forEach((month, index) => {
      expect(rows[index + 1][npsColumn]).toBe(inr(month.employerNps))
      expect(rows[index + 1][grossColumn]).toBe(inr(month.gross))
      expect(rows[index + 1][shareColumn]).toBe(inr(-month.shareContribution))
      expect(rows[index + 1][netColumn]).toBe(inr(month.net))
    })
    expect(rows[13][npsColumn]).toBe(inr(fy.employerNps))
    expect(rows[13][shareColumn]).toBe(`−${inr(fy.shareContribution)}`)
    expect(rows[13][netColumn]).toBe(inr(fy.netFromPayroll))
  })
})
