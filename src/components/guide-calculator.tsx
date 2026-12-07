import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CALCULATOR_EXAMPLE, calculateSeasonTickets, type SeasonTicketInputs } from "@/lib/season-ticket-calculator";

const fields: { key: keyof SeasonTicketInputs; label: string; optional?: boolean; money?: boolean }[] = [
  { key: "price", label: "Package price including fees ($)", money: true },
  { key: "seats", label: "Number of seats" },
  { key: "games", label: "Number of home games" },
  { key: "gamesUsed", label: "Games you'll actually use, for the whole group" },
  { key: "people", label: "Number of people sharing" },
  { key: "singleGamePrice", label: "Single-game price for one seat ($)", money: true, optional: true },
];
const currency = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
const number = (value: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);

export function GuideCalculator() {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(({ key }) => [key, String(CALCULATOR_EXAMPLE[key] ?? "")])) as Record<keyof SeasonTicketInputs, string>);
  const parsed = Object.fromEntries(fields.filter(({ optional, key }) => !optional || values[key] !== "").map(({ key }) => [key, values[key] === "" ? NaN : Number(values[key])])) as SeasonTicketInputs;
  const { errors, results } = calculateSeasonTickets(parsed);
  return <section aria-labelledby="calculator-title" className="my-10 rounded-lg border border-primary/30 bg-card p-5 sm:p-7">
    <h2 id="calculator-title" className="mt-0! mb-0! font-display text-2xl font-extrabold">Season-ticket cost calculator</h2>
    <div className="mt-6 grid gap-5 sm:grid-cols-2">
      {fields.map(({ key, label, optional, money }) => <div key={key} className="space-y-2">
        <Label htmlFor={`calculator-${key}`} className="block leading-5 sm:min-h-10">{label}{optional && <span className="text-muted-foreground"> (optional)</span>}</Label>
        <Input id={`calculator-${key}`} type="number" inputMode={money ? "decimal" : "numeric"} min={money ? 0 : 1} step={money ? "0.01" : "1"} required={!optional} value={values[key]} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `calculator-${key}-error` : undefined} className="h-11 font-mono" />
        {errors[key] && <p id={`calculator-${key}-error`} className="text-sm text-destructive">{errors[key]}</p>}
      </div>)}
    </div>
    <div aria-live="polite" aria-atomic="true" className="mt-7 border-t pt-6">
      {results ? <>
        <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
          {[
            ["Cost per seat per game", currency(results.costPerSeatPerGame)],
            ["Cost per game you'll actually use (all seats)", currency(results.costPerUsedGame)],
            ["Each person's share", currency(results.sharePerPerson)],
            ["Games per person", number(results.gamesPerPerson)],
          ].map(([label, value]) => <div key={label}><dt className="text-sm leading-5 text-muted-foreground">{label}</dt><dd className="mt-2 break-words font-mono text-2xl font-semibold text-primary">{value}</dd></div>)}
        </dl>
        {results.comparison && <p className="mt-6 border-l-2 border-primary pl-4 text-sm leading-6">Season tickets come out <strong className="text-primary">{results.comparison.outcome}</strong> than buying single games{results.comparison.differencePerSeatPerGame > 0 ? ` by ${currency(results.comparison.differencePerSeatPerGame)} per seat per game you'll actually use.` : " for the games you'll actually use."}</p>}
      </> : <p className="text-sm text-muted-foreground">Check the highlighted inputs to see your costs.</p>}
    </div>
  </section>;
}