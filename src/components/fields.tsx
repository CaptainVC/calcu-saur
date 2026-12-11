import * as React from "react"
import { cn } from "cn"
import { InfoIcon } from "lucide-react"

import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { inrShort } from "@/lib/format"

export function InfoTip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label="More information"
        className={cn("inline-flex shrink-0 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50", className)}
      >
        <InfoIcon className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent className="max-w-72 text-pretty">{children}</TooltipContent>
    </Tooltip>
  )
}

function FieldShell({
  id,
  label,
  info,
  hint,
  control,
}: {
  id?: string
  label: React.ReactNode
  info?: React.ReactNode
  hint?: React.ReactNode
  control: React.ReactNode
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
      <div className="flex min-w-0 items-center gap-1.5">
        <Label htmlFor={id} className="text-[13px] leading-snug font-normal text-foreground/90">
          {label}
        </Label>
        {info && <InfoTip>{info}</InfoTip>}
      </div>
      {control}
      {hint && <p className="col-span-2 -mt-0.5 text-xs leading-snug text-muted-foreground">{hint}</p>}
    </div>
  )
}

type Unit = "inr" | "pct" | "times" | "year" | "none"

const groupedInr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 })

function display(value: number | null, unit: Unit) {
  if (value === null) return ""
  return unit === "inr" ? groupedInr.format(value) : String(value)
}

const parse = (text: string) => text.replace(/[,₹%×x\s]/gi, "")

export interface NumberInputProps {
  id?: string
  value: number | null
  onChange: (value: number | null) => void
  unit?: Unit
  /** Empty input maps to `null` (shown as `placeholder`) instead of 0. */
  nullable?: boolean
  placeholder?: string
  invalid?: boolean
  className?: string
  "aria-label"?: string
  onFocusChange?: (focused: boolean) => void
}

/** Accepts grouped numbers like 11,80,000 and keeps the user's draft while typing. */
export function NumberInput({
  id,
  value,
  onChange,
  unit = "none",
  nullable,
  placeholder,
  invalid,
  className,
  "aria-label": ariaLabel,
  onFocusChange,
}: NumberInputProps) {
  const [draft, setDraft] = React.useState(() => display(value, unit))
  const lastEmitted = React.useRef(value)

  // Pick up external changes (reset, migration) without fighting the user's typing.
  React.useEffect(() => {
    if (value !== lastEmitted.current) {
      lastEmitted.current = value
      setDraft(display(value, unit))
    }
  }, [value, unit])

  const cleaned = parse(draft)
  const unparsable = cleaned !== "" && !Number.isFinite(Number(cleaned))

  const handleChange = (text: string) => {
    setDraft(text)
    const c = parse(text)
    if (c === "") {
      const next = nullable ? null : 0
      lastEmitted.current = next
      onChange(next)
      return
    }
    const n = Number(c)
    if (Number.isFinite(n)) {
      lastEmitted.current = n
      onChange(n)
    }
  }

  return (
    <InputGroup className={cn("w-36", className)}>
      {unit === "inr" && (
        <InputGroupAddon>
          <InputGroupText>₹</InputGroupText>
        </InputGroupAddon>
      )}
      <InputGroupInput
        id={id}
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        className="text-right"
        value={draft}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={invalid || unparsable || undefined}
        onValueChange={handleChange}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => {
          onFocusChange?.(false)
          setDraft(display(lastEmitted.current, unit))
        }}
      />
      {(unit === "pct" || unit === "times") && (
        <InputGroupAddon align="inline-end">
          <InputGroupText>{unit === "pct" ? "%" : "×"}</InputGroupText>
        </InputGroupAddon>
      )}
    </InputGroup>
  )
}

export interface NumberFieldProps extends Omit<NumberInputProps, "invalid" | "onFocusChange" | "className" | "aria-label"> {
  id: string
  label: React.ReactNode
  info?: React.ReactNode
  hint?: React.ReactNode
  min?: number
  max?: number
  /** Show a compact ₹ L / Cr reading under money inputs. */
  amountHint?: boolean
  className?: string
}

export function NumberField({ label, info, hint, min, max, amountHint, className, ...input }: NumberFieldProps) {
  const [focused, setFocused] = React.useState(false)
  const { value, unit = "none" } = input
  const showAmount = amountHint ?? unit === "inr"
  const outOfRange = value !== null && ((min !== undefined && value < min) || (max !== undefined && value > max))

  const compact = showAmount && value !== null && !focused && Math.abs(value) >= 1000 ? inrShort(value) : null
  const rangeHint = outOfRange
    ? `Expected ${min !== undefined ? `≥ ${min}` : ""}${min !== undefined && max !== undefined ? " and " : ""}${max !== undefined ? `≤ ${max}` : ""}`
    : null
  const hintNode =
    rangeHint || hint || compact ? (
      <span className={cn(rangeHint && "text-destructive")}>
        {rangeHint ?? hint}
        {!rangeHint && hint && compact ? " · " : null}
        {!rangeHint && compact}
      </span>
    ) : null

  return (
    <div className={className}>
      <FieldShell
        id={input.id}
        label={label}
        info={info}
        hint={hintNode}
        control={<NumberInput {...input} invalid={outOfRange} onFocusChange={setFocused} />}
      />
    </div>
  )
}

export function SelectField<T extends string>({
  label,
  value,
  onChange,
  items,
  info,
  hint,
}: {
  label: React.ReactNode
  value: T
  onChange: (value: T) => void
  items: { value: T; label: string }[]
  info?: React.ReactNode
  hint?: React.ReactNode
}) {
  return (
    <FieldShell
      label={label}
      info={info}
      hint={hint}
      control={
        <Select items={items} value={value} onValueChange={(v) => v !== null && onChange(v as T)}>
          <SelectTrigger className="w-36" aria-label={typeof label === "string" ? label : undefined}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    />
  )
}

export function SwitchField({
  id,
  label,
  checked,
  onChange,
  hint,
}: {
  id: string
  label: React.ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: React.ReactNode
}) {
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      control={<Switch id={id} checked={checked} onCheckedChange={(c) => onChange(c === true)} />}
    />
  )
}
