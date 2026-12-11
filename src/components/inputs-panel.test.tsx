import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, expect, it, vi } from "vitest"

import type { InputsApi } from "@/hooks/use-inputs"
import { DEFAULT_INPUTS } from "@/lib/defaults"
import { buildModel } from "@/lib/payroll"

afterEach(() => vi.unstubAllGlobals())

it("starts all input sections collapsed on desktop", async () => {
  vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) })
  const { InputsPanel } = await import("./inputs-panel")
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
  const html = renderToStaticMarkup(<InputsPanel api={api} model={buildModel(DEFAULT_INPUTS)} onOpenTimeline={vi.fn()} />)
  expect(html.match(/aria-expanded="false"/g)).toHaveLength(5)
  expect(html).not.toContain('aria-expanded="true"')
})
