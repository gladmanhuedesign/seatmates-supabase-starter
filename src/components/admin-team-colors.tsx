import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RotateCcw, Save, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TeamBadge } from "@/components/team-badge";
import { listAdminTeamColors, saveAdminTeamColors } from "@/lib/team-color-admin.functions";
import { teamColorEditSchema, type TeamColorEdit } from "@/lib/team-color-editor";
import { adminTeamColorsQuery } from "@/lib/team-color-admin-query";
import { badgeInk, teamPillColors, type TeamColors } from "@/lib/team-colors";
import { TeamNamePill } from "@/components/team-name-pill";

export type Team = Awaited<ReturnType<typeof listAdminTeamColors>>[number];
const leagues: Record<number, string> = { 1: "MLB", 12: "NBA", 57: "NHL" };

export function AdminTeamColors() {
  const query = useQuery(adminTeamColorsQuery);
  const teams = query.data ?? [];
  const [search, setSearch] = useState("");
  const [league, setLeague] = useState("all");
  const shown = teams.filter((t) => (league === "all" || String(t.leagueId) === league) && `${t.name} ${t.code}`.toLowerCase().includes(search.toLowerCase()));
  if (query.isPending) return <p role="status" className="py-8 text-muted-foreground">Loading team colors…</p>;
  if (query.isError) return <div className="py-8"><p className="text-muted-foreground">Couldn't load team colors.</p><Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>Try again</Button></div>;
  return (
    <section className="pt-6" aria-labelledby="team-colors-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 id="team-colors-title" className="text-2xl font-bold">Team colors</h2><p className="mt-1 text-sm text-muted-foreground">{teams.length} teams · {teams.filter((t) => t.customized).length} customized</p></div>
        <div className="flex w-full gap-2 sm:w-auto">
          <div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input aria-label="Search teams" placeholder="Search teams" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" /></div>
          <select aria-label="Filter by league" value={league} onChange={(e) => setLeague(e.target.value)} className="h-9 rounded-md border bg-card px-3 text-sm"><option value="all">All leagues</option>{Object.entries(leagues).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
        </div>
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">{shown.map((team) => <TeamColorRow key={team.key} team={team} />)}</div>
      {shown.length === 0 && <p className="py-8 text-sm text-muted-foreground">No teams found.</p>}
    </section>
  );
}

export function TeamColorRow({ team, embedded = false, onPreviewChange }: { team: Team; embedded?: boolean; onPreviewChange?: (name: string, colors: TeamColors) => void }) {
  const [primary, setPrimary] = useState(team.colors.primary);
  const [secondary, setSecondary] = useState(team.colors.secondary);
  const [pillBorder, setPillBorder] = useState<string | null>(team.colors.pill?.border ?? null);
  const [pillBackground, setPillBackground] = useState<string | null>(team.colors.pill?.background ?? null);
  const [pillText, setPillText] = useState<string | null>(team.colors.pill?.text ?? null);
  const save = useServerFn(saveAdminTeamColors);
  const qc = useQueryClient();
  const edit = { action: "save" as const, leagueId: team.leagueId, code: team.code, primary, secondary, pillBorder, pillBackground, pillText };
  const valid = teamColorEditSchema.safeParse(edit).success;
  const colors = useMemo(() => ({
    primary: /^#[0-9a-f]{6}$/i.test(primary) ? primary : team.colors.primary,
    secondary: /^#[0-9a-f]{6}$/i.test(secondary) ? secondary : team.colors.secondary,
    pill: {
      border: pillBorder && /^#[0-9a-f]{6}$/i.test(pillBorder) ? pillBorder : null,
      background: pillBackground && /^#[0-9a-f]{6}$/i.test(pillBackground) ? pillBackground : null,
      text: pillText && /^#[0-9a-f]{6}$/i.test(pillText) ? pillText : null,
    },
  }), [primary, secondary, pillBorder, pillBackground, pillText, team.colors.primary, team.colors.secondary]);
  useEffect(() => { onPreviewChange?.(team.name, colors); }, [onPreviewChange, team.name, colors]);
  const dirty = primary.toUpperCase() !== team.colors.primary.toUpperCase() || secondary.toUpperCase() !== team.colors.secondary.toUpperCase()
    || pillBorder !== (team.colors.pill?.border ?? null) || pillBackground !== (team.colors.pill?.background ?? null) || pillText !== (team.colors.pill?.text ?? null);
  const mutation = useMutation({
    mutationFn: (edit: TeamColorEdit) => save({ data: edit }),
    onSuccess: async (palette, edit) => {
      setPrimary(palette.primary); setSecondary(palette.secondary);
      const pill = "pill" in palette ? palette.pill : undefined;
      setPillBorder(pill?.border ?? null); setPillBackground(pill?.background ?? null); setPillText(pill?.text ?? null);
      qc.setQueryData(adminTeamColorsQuery.queryKey, (rows: Team[] | undefined) => rows?.map((row) => row.key === team.key ? { ...row, colors: { primary: palette.primary, secondary: palette.secondary, ...(pill ? { pill } : {}) }, customized: palette.customized } : row));
      await qc.invalidateQueries();
      toast.success(edit.action === "restore" ? `${team.name}: original colors restored` : `${team.name}: colors saved`);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't save colors"),
  });
  const vars = { "--team-primary": colors.primary, "--team-secondary": colors.secondary } as CSSProperties;
  const resolvedPill = teamPillColors(colors);
  const Container = embedded ? "div" : "article";
  return (
    <Container className={embedded ? "mb-6 border-b pb-5" : "rounded-lg border bg-card p-4"} aria-label={`${team.name} colors`}>
      {!embedded && <div className="mb-4 flex items-center gap-3"><TeamBadge leagueId={team.leagueId} colors={colors} size={36} className="shrink-0" /><div className="min-w-0"><h3 className="font-bold">{team.name}</h3><p className="text-xs text-muted-foreground">{leagues[team.leagueId]}{team.customized ? " · Customized" : " · Original"}</p></div></div>}
      <div className="grid grid-cols-2 gap-3">
        <ColorField label="Primary" teamName={team.name} value={primary} preview={colors.primary} onChange={setPrimary} disabled={mutation.isPending} />
        <ColorField label="Secondary" teamName={team.name} value={secondary} preview={colors.secondary} onChange={setSecondary} disabled={mutation.isPending} />
      </div>
      <fieldset className="mt-4"><legend className="text-sm font-semibold">Team-name pill</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <PillColorField label="Pill border" teamName={team.name} value={pillBorder} fallback={colors.secondary} onChange={setPillBorder} disabled={mutation.isPending} />
          <PillColorField label="Pill background" teamName={team.name} value={pillBackground} fallback={colors.primary} onChange={setPillBackground} disabled={mutation.isPending} />
          <PillColorField label="Pill text" teamName={team.name} value={pillText} fallback={badgeInk({ primary: resolvedPill.background, secondary: resolvedPill.background })} onChange={setPillText} disabled={mutation.isPending} />
        </div>
      </fieldset>
      <div className="team-color-example mt-4 flex min-h-20 items-center gap-3 border-l-4 p-3" style={vars} aria-label={`${team.name} game tile preview`}>
        <TeamBadge leagueId={team.leagueId} colors={colors} size={28} className="shrink-0" />
        <div className="min-w-0"><TeamNamePill name={team.name} colors={colors} /><p className="text-xs text-muted-foreground">Home game · 7:00 PM</p><span className="team-color-example-accent mt-1 block h-1 w-12 rounded-full" /></div>
      </div>
      {!valid && <p className="mt-2 text-xs text-destructive">Use # followed by six hex digits.</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="ghost" disabled={mutation.isPending || (!team.customized && !dirty)} onClick={() => mutation.mutate({ action: "restore", leagueId: team.leagueId, code: team.code })}><RotateCcw />Restore original colors</Button>
        <Button size="sm" disabled={mutation.isPending || !valid || !dirty} onClick={() => mutation.mutate(edit)}><Save />{mutation.isPending ? "Saving…" : "Save colors"}</Button>
      </div>
    </Container>
  );
}

function PillColorField({ label, teamName, value, fallback, onChange, disabled }: { label: string; teamName: string; value: string | null; fallback: string; onChange: (value: string | null) => void; disabled: boolean }) {
  const preview = value && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  return <div className="min-w-0">
    <label className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={value !== null} disabled={disabled} onChange={(e) => onChange(e.target.checked ? fallback : null)} />Custom {label.toLowerCase().replace("pill ", "")}</label>
    <ColorField label={label} teamName={teamName} value={value ?? fallback} preview={preview} onChange={onChange} disabled={disabled || value === null} />
  </div>;
}

function ColorField({ label, teamName, value, preview, onChange, disabled }: { label: string; teamName: string; value: string; preview: string; onChange: (value: string) => void; disabled: boolean }) {
  return <label className="block min-w-0"><span className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</span><div className="flex items-center gap-2"><Input type="color" aria-label={`${teamName} ${label.toLowerCase()} color picker`} value={preview} onChange={(e) => onChange(e.target.value.toUpperCase())} disabled={disabled} className="size-9 shrink-0 cursor-pointer p-1" /><Input aria-label={`${teamName} ${label.toLowerCase()} hex color`} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} maxLength={7} spellCheck={false} className="min-w-0 font-mono text-xs" /></div></label>;
}