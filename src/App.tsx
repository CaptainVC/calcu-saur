import * as React from "react"
import {
  BookOpenIcon,
  BriefcaseBusinessIcon,
  CalendarDaysIcon,
  LayoutDashboardIcon,
  MoonIcon,
  PiggyBankIcon,
  ReceiptTextIcon,
  RouteIcon,
  RotateCcwIcon,
  ScaleIcon,
  SlidersHorizontalIcon,
  SunIcon,
} from "lucide-react"

import { AppLogo } from "@/components/app-logo"
import { InputsPanel } from "@/components/inputs-panel"
import { KpiStrip } from "@/components/summary"
import { CtcTab } from "@/components/tabs/ctc-tab"
import { GuideTab } from "@/components/tabs/guide-tab"
import { MonthlyTab } from "@/components/tabs/monthly-tab"
import { OverviewTab } from "@/components/tabs/overview-tab"
import { PayTimelineTab } from "@/components/tabs/pay-timeline-tab"
import { RetirementTab } from "@/components/tabs/retirement-tab"
import { RulesTab } from "@/components/tabs/rules-tab"
import { ScenariosTab } from "@/components/tabs/scenarios-tab"
import { TaxTab } from "@/components/tabs/tax-tab"
import { useTheme } from "@/components/theme-provider"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useInputs } from "@/hooks/use-inputs"
import { buildModel, timelineLabels } from "@/lib/payroll"

const TABS = [
  { value: "overview", label: "Overview", icon: LayoutDashboardIcon },
  { value: "timeline", label: "Pay timeline", icon: RouteIcon },
  { value: "monthly", label: "Monthly", icon: CalendarDaysIcon },
  { value: "ctc", label: "CTC", icon: BriefcaseBusinessIcon },
  { value: "retirement", label: "EPF & NPS", icon: PiggyBankIcon },
  { value: "tax", label: "Tax", icon: ReceiptTextIcon },
  { value: "scenarios", label: "Scenarios", icon: SlidersHorizontalIcon },
  { value: "rules", label: "Tax rules", icon: ScaleIcon },
  { value: "guide", label: "How it works", icon: BookOpenIcon },
] as const

type TabValue = (typeof TABS)[number]["value"]

const readHashTab = (): TabValue => TABS.find((t) => t.value === window.location.hash.slice(1))?.value ?? "overview"

function useHashTab(): [TabValue, (v: TabValue) => void] {
  const [tab, setTab] = React.useState<TabValue>(readHashTab)
  React.useEffect(() => {
    const onHash = () => setTab(readHashTab())
    window.addEventListener("hashchange", onHash)
    return () => window.removeEventListener("hashchange", onHash)
  }, [])
  const update = React.useCallback((v: TabValue) => {
    setTab(v)
    history.replaceState(null, "", `#${v}`)
  }, [])
  return [tab, update]
}

function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const isDark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
  return (
    <Button variant="ghost" size="icon" aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"} onClick={() => setTheme(isDark ? "light" : "dark")}>
      {isDark ? <SunIcon /> : <MoonIcon />}
    </Button>
  )
}

function ResetButton({ onReset }: { onReset: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="outline" size="sm" />}>
        <RotateCcwIcon /> <span className="hidden sm:inline">Reset</span>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reset every input?</AlertDialogTitle>
          <AlertDialogDescription>
            Salary, bonus, scenario and tax-rule inputs go back to the defaults. Your saved values in this browser are cleared.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogCancel variant="destructive" onClick={onReset}>
            Reset
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function App() {
  const api = useInputs()
  const { inputs } = api
  const model = React.useMemo(() => buildModel(inputs), [inputs])
  const [tab, setTab] = useHashTab()
  const t = timelineLabels(inputs)

  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-30 h-16 border-b bg-background/85 backdrop-blur supports-backdrop-filter:bg-background/70">
        <div className="mx-auto flex h-full max-w-[1680px] items-center gap-3 px-4 lg:px-6">
          <AppLogo className="size-9 shrink-0 drop-shadow-sm" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold tracking-tight">Salary, Bonus &amp; Tax Planner</h1>
            <p className="truncate text-xs text-muted-foreground">
              India · new tax regime · {t.fy1} &amp; {t.fy2} · amounts in ₹
            </p>
          </div>
          <ThemeToggle />
          <ResetButton onReset={api.reset} />
        </div>
      </header>

      {/* Mobile order: results → inputs → details. Desktop: sticky inputs column on the left. */}
      <div className="mx-auto grid max-w-[1680px] items-start gap-5 px-4 py-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-x-6 lg:px-6 2xl:grid-cols-[380px_minmax(0,1fr)]">
        <section aria-label="Summary" className="order-1 flex min-w-0 flex-col gap-5 lg:col-start-2 lg:row-start-1">
          {api.migrated && (
            <Alert>
              <AlertTitle>Imported your saved inputs from the previous version</AlertTitle>
              <AlertDescription>Everything you had entered in the old calculator has been carried over.</AlertDescription>
              <AlertAction>
                <Button variant="ghost" size="sm" onClick={api.dismissMigrated}>
                  Dismiss
                </Button>
              </AlertAction>
            </Alert>
          )}
          <KpiStrip inputs={inputs} model={model} />
        </section>

        <aside
          aria-label="Inputs"
          className="order-2 lg:sticky lg:top-22 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:max-h-[calc(100svh-7rem)] lg:overflow-y-auto lg:overscroll-contain lg:rounded-xl"
        >
          <InputsPanel
            api={api}
            model={model}
            onOpenTimeline={() => {
              setTab("timeline")
              document.getElementById("results-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" })
            }}
          />
        </aside>

        <main className="order-3 flex min-w-0 flex-col gap-5 lg:col-start-2 lg:row-start-2">
          <Tabs id="results-tabs" value={tab} onValueChange={(v) => v && setTab(v as TabValue)} className="scroll-mt-20 gap-4">
            <div className="-mx-1 overflow-x-auto px-1 pb-1">
              <TabsList variant="line" className="w-max">
                {TABS.map(({ value, label, icon: Icon }) => (
                  <TabsTrigger key={value} value={value} className="px-3">
                    <Icon /> {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <TabsContent value="overview"><OverviewTab inputs={inputs} model={model} /></TabsContent>
            <TabsContent value="timeline"><PayTimelineTab api={api} /></TabsContent>
            <TabsContent value="monthly"><MonthlyTab api={api} model={model} /></TabsContent>
            <TabsContent value="ctc"><CtcTab inputs={inputs} model={model} /></TabsContent>
            <TabsContent value="retirement"><RetirementTab api={api} /></TabsContent>
            <TabsContent value="tax"><TaxTab inputs={inputs} model={model} /></TabsContent>
            <TabsContent value="scenarios"><ScenariosTab api={api} /></TabsContent>
            <TabsContent value="rules"><RulesTab api={api} /></TabsContent>
            <TabsContent value="guide"><GuideTab inputs={inputs} model={model} /></TabsContent>
          </Tabs>

          <footer className="pt-2 pb-6 text-xs text-muted-foreground">
            Inputs are saved in this browser only. Planning estimate, not tax advice.
          </footer>
        </main>
      </div>
    </div>
  )
}

export default App
