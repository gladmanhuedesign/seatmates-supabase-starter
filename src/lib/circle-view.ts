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
  hasRowbird?: boolean;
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

type ContactRow = { id: string; owner_user_id: string; first_name: string; last_name: string; email: string | null; phone: string | null; user_id: string | null };

/** What a viewer may see of one contact: details and the "Has Rowbird" flag are owner-only. */
export function contactForViewer(r: ContactRow, viewerId: string, ownerName: string): CircleContact {
  const owner = r.owner_user_id === viewerId;
  return {
    id: r.id, ownerId: r.owner_user_id, ownerName, firstName: r.first_name, lastName: r.last_name,
    email: owner ? r.email : null, phone: owner ? r.phone : null, hasRowbird: owner && !!r.user_id,
  };
}
