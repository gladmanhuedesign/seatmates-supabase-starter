import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { OTHER_TEAM, filterWaitlistTeams, shouldOfferOtherTeam, type WaitlistTeam } from "@/lib/waitlist-entry";
import { cn } from "@/lib/utils";

type Props = {
  teams: readonly WaitlistTeam[];
  value: string;
  onSelect: (teamId: string, customTeam?: string) => void;
};

export function WaitlistTeamPicker({ teams, value, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const matches = useMemo(() => filterWaitlistTeams(teams, search), [teams, search]);
  const selected = teams.find((team) => team.id === value);
  const other = value === OTHER_TEAM;

  function choose(teamId: string) {
    onSelect(teamId);
    setSearch("");
    setOpen(false);
  }

  function chooseOther() {
    onSelect(OTHER_TEAM, search.trim());
    setSearch("");
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id="wl-team"
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-controls="wl-team-results"
          className="group h-12 w-full justify-between px-3 font-normal"
        >
          <span className={cn("truncate", !selected && !other && "text-muted-foreground group-hover:text-accent-foreground/70 group-data-[state=open]:text-accent-foreground/70")}>
            {selected ? selected.name : other ? "Other team" : "Pick your team"}
          </span>
          <ChevronsUpDown className="ml-2 text-muted-foreground group-hover:text-accent-foreground/70 group-data-[state=open]:text-accent-foreground/70" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
        <Command shouldFilter={false}>
          <CommandInput
            value={search}
            onValueChange={setSearch}
            maxLength={60}
            placeholder="Search team, city or league"
            aria-label="Search teams"
          />
          <CommandList id="wl-team-results" className="max-h-72">
            {matches.map((team) => (
              <CommandItem key={team.id} value={team.id} onSelect={() => choose(team.id)} className="cursor-pointer py-2.5">
                <Check className={cn(value === team.id ? "opacity-100" : "opacity-0")} />
                <span>{team.name}</span>
                <span className="ml-auto pl-3 text-xs opacity-60">{team.league}</span>
              </CommandItem>
            ))}
            {matches.length === 0 && (
              <p className="px-3 py-3 text-sm text-muted-foreground">No teams match “{search.trim()}”.</p>
            )}
          </CommandList>
          {shouldOfferOtherTeam(search) && (
            <button
              type="button"
              onClick={chooseOther}
              className="flex w-full items-center gap-2 border-t border-border/70 px-3 py-3 text-left text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <Plus className="size-4 shrink-0" />
              <span>Don&apos;t see your team? Tell us what you&apos;re looking for</span>
            </button>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
