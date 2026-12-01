import { useState } from "react";
import { Search, UsersRound } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { MemberAvatar } from "@/components/member-avatar";
import type { getOfferAudience } from "@/lib/offers.functions";
import type { OfferSelection } from "@/lib/rules";

type Audience = Awaited<ReturnType<typeof getOfferAudience>>;
type Person = Audience["inner"][number];
type SelectionKey = "innerContactIds" | "groupUserIds";

export function OfferRecipientPicker({
  audience,
  value,
  onChange,
  disabled = false,
}: {
  audience: Audience;
  value: OfferSelection;
  onChange: (selection: OfferSelection) => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const individualCount = new Set([...(value.innerContactIds ?? []), ...value.groupUserIds]).size;

  function togglePeople(key: SelectionKey, people: Person[], checked: boolean) {
    onChange({ ...value, [key]: checked ? people.map((p) => p.userId) : [] });
  }

  function togglePerson(key: SelectionKey, userId: string, checked: boolean) {
    const current = value[key] ?? [];
    onChange({
      ...value,
      [key]: checked ? [...new Set([...current, userId])] : current.filter((id) => id !== userId),
    });
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Find a person"
          placeholder="Find a person by name"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      <AudienceSection
        title="Your inner circle"
        description="Choose everyone or only specific people. People without a Rowbird account get a link to claim it."
        people={audience.innerContacts}
        selectionKey="innerContactIds"
        query={query}
        value={value}
        disabled={disabled}
        onToggleAll={togglePeople}
        onTogglePerson={togglePerson}
      />

      <AudienceSection
        title="Group members"
        description="Choose the whole group or a subset of its members."
        people={audience.group}
        selectionKey="groupUserIds"
        query={query}
        value={value}
        disabled={disabled}
        onToggleAll={togglePeople}
        onTogglePerson={togglePerson}
      />

      <div className={`rounded-xl border p-4 ${value.includeOuter ? "border-primary bg-primary/5" : "bg-card"}`}>
        <div className="flex items-start gap-3">
          <Checkbox
            id="offer-outer"
            aria-label="Select the whole group-wide circle"
            checked={value.includeOuter}
            disabled={disabled || audience.outerCount === 0}
            onCheckedChange={(checked) => onChange({ ...value, includeOuter: checked === true })}
            className="mt-0.5"
          />
          <label htmlFor="offer-outer" className="min-w-0 flex-1 cursor-pointer">
            <span className="flex items-center gap-2 font-semibold">
              <UsersRound className="size-4 shrink-0 text-primary" />
              Group-wide circle
            </span>
            <span className="mt-1 block text-sm text-muted-foreground">
              All or nothing: everyone in other members' inner circles receives the offer. Individual selection isn’t available here.
            </span>
            <span className="mt-1.5 block text-xs font-semibold text-muted-foreground">
              {audience.outerCount} {audience.outerCount === 1 ? "person" : "people"} available
            </span>
          </label>
        </div>
      </div>

      <div className="rounded-lg bg-secondary/60 px-3 py-2.5 text-sm">
        <p className="font-semibold">
          {individualCount} {individualCount === 1 ? "individual" : "individuals"} selected
          {value.includeOuter && audience.outerCount > 0 ? " plus the whole group-wide circle" : ""}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Only newly selected people are notified. Recipients won’t see who else received the offer.
        </p>
      </div>
    </div>
  );
}

function AudienceSection({
  title,
  description,
  people,
  selectionKey,
  query,
  value,
  disabled,
  onToggleAll,
  onTogglePerson,
}: {
  title: string;
  description: string;
  people: Person[];
  selectionKey: SelectionKey;
  query: string;
  value: OfferSelection;
  disabled: boolean;
  onToggleAll: (key: SelectionKey, people: Person[], checked: boolean) => void;
  onTogglePerson: (key: SelectionKey, userId: string, checked: boolean) => void;
}) {
  const normalized = query.trim().toLowerCase();
  const filtered = normalized ? people.filter((p) => p.name.toLowerCase().includes(normalized)) : people;
  const selected = value[selectionKey] ?? [];
  const allSelected = people.length > 0 && people.every((p) => selected.includes(p.userId));

  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <div className="border-b px-4 py-3">
        <div className="flex items-start gap-3">
          <Checkbox
            id={`offer-all-${selectionKey}`}
            aria-label={`Select entire ${title.toLowerCase()}`}
            checked={allSelected}
            disabled={disabled || people.length === 0}
            onCheckedChange={(checked) => onToggleAll(selectionKey, people, checked === true)}
            className="mt-0.5"
          />
          <div className="min-w-0 flex-1">
            <label htmlFor={`offer-all-${selectionKey}`} className="cursor-pointer font-semibold">
              Entire {title.toLowerCase()}
            </label>
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
          </div>
          <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">
            {selected.length}/{people.length}
          </span>
        </div>
      </div>

      <div className="divide-y">
        {filtered.length === 0 ? (
          <p className="px-4 py-5 text-center text-sm text-muted-foreground">
            {people.length === 0 ? "Nobody available here yet." : "No people match your search."}
          </p>
        ) : (
          filtered.map((person) => {
            const checked = selected.includes(person.userId);
            const id = `offer-${selectionKey}-${person.userId}`;
            return (
              <div key={person.userId} className={`flex items-center gap-3 px-4 py-2.5 ${checked ? "bg-primary/5" : ""}`}>
                <Checkbox
                  id={id}
                  aria-label={`Select ${person.name}`}
                  checked={checked}
                  disabled={disabled}
                  onCheckedChange={(next) => onTogglePerson(selectionKey, person.userId, next === true)}
                />
                <MemberAvatar name={person.name} avatar={person.avatar} color={person.color} size={30} />
                <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer truncate text-sm font-semibold">
                  {person.name}
                </label>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
