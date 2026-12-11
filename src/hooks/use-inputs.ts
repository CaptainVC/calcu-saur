import * as React from "react"

import { DEFAULT_INPUTS } from "@/lib/defaults"
import { clearInputs, loadInputs, saveInputs } from "@/lib/storage"
import type { CtcYearInputs, Inputs, RetirementInputs, ScenarioInputs, TaxRules } from "@/lib/types"

export function useInputs() {
  const [initial] = React.useState(loadInputs)
  const [inputs, setInputs] = React.useState<Inputs>(initial.inputs)
  const [migrated, setMigrated] = React.useState(initial.source === "migrated")

  React.useEffect(() => {
    const id = window.setTimeout(() => saveInputs(inputs), 250)
    return () => window.clearTimeout(id)
  }, [inputs])

  const set = React.useCallback(<K extends keyof Inputs>(key: K, value: Inputs[K]) => {
    setInputs((prev) => ({ ...prev, [key]: value }))
  }, [])

  const setYear = React.useCallback((year: "y1" | "y2", patch: Partial<CtcYearInputs>) => {
    setInputs((prev) => ({ ...prev, [year]: { ...prev[year], ...patch } }))
  }, [])

  const setTax = React.useCallback((patch: Partial<TaxRules>) => {
    setInputs((prev) => ({ ...prev, tax: { ...prev.tax, ...patch } }))
  }, [])

  const setScenarios = React.useCallback((patch: Partial<ScenarioInputs>) => {
    setInputs((prev) => ({ ...prev, scenarios: { ...prev.scenarios, ...patch } }))
  }, [])

  const setRetirement = React.useCallback((patch: Partial<RetirementInputs>) => {
    setInputs((prev) => ({ ...prev, retirement: { ...prev.retirement, ...patch } }))
  }, [])

  const reset = React.useCallback(() => {
    clearInputs()
    setInputs(DEFAULT_INPUTS)
    setMigrated(false)
  }, [])

  const dismissMigrated = React.useCallback(() => setMigrated(false), [])

  return { inputs, set, setYear, setTax, setScenarios, setRetirement, reset, migrated, dismissMigrated }
}

export type InputsApi = ReturnType<typeof useInputs>
