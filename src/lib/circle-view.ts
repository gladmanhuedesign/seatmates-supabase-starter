// Browser-safe helpers for the Circles page's group-wide list.
// Keep this module free of React and server imports so the route and tests can both use it.

export type CircleContact = {
  id: string;
  ownerId: string;
  ownerName: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
};

export type CircleOwnerGroup = {
  ownerId: string;
  ownerName: string;
  contacts: CircleContact[];
};

/**
 * The group-wide circle, grouped by the member who added each person.
 * The viewer's own inner circle is left out: they are already part of the
 * group-wide circle, so listing it back to them adds nothing.
 */
export function groupWideByOwner(contacts: CircleContact[], me: string): CircleOwnerGroup[] {
  const byOwner = new Map<string, CircleContact[]>();
  for (const c of contacts) {
    if (c.ownerId === me) continue;
    byOwner.set(c.ownerId, [...(byOwner.get(c.ownerId) ?? []), c]);
  }
  return [...byOwner.entries()].map(([ownerId, list]) => ({
    ownerId,
    ownerName: list[0]?.ownerName || "Member",
    contacts: list,
  }));
}
