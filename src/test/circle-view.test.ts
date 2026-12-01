import { describe, expect, it } from "vitest";
import { groupWideByOwner, type CircleContact } from "@/lib/circle-view";

const contact = (id: string, ownerId: string, ownerName: string, firstName: string): CircleContact => ({
  id,
  ownerId,
  ownerName,
  firstName,
  lastName: "Doe",
  email: null,
  phone: null,
});

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

describe("groupWideByOwner", () => {
  it("leaves the viewer's own inner circle out of the group-wide list", () => {
    const groups = groupWideByOwner(
      [contact("a", ME, "You", "Mine"), contact("b", OTHER, "Sam", "Theirs")],
      ME,
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]?.ownerId).toBe(OTHER);
    expect(groups[0]?.contacts.map((c) => c.id)).toEqual(["b"]);
  });

  it("keeps every other member's inner circle, grouped per member", () => {
    const groups = groupWideByOwner(
      [
        contact("a", OTHER, "Sam", "Ana"),
        contact("b", OTHER, "Sam", "Bo"),
        contact("c", "33333333-3333-4333-8333-333333333333", "Lee", "Cy"),
      ],
      ME,
    );
    expect(groups.map((g) => g.ownerName)).toEqual(["Sam", "Lee"]);
    expect(groups[0]?.contacts.map((c) => c.firstName)).toEqual(["Ana", "Bo"]);
    expect(groups[1]?.contacts.map((c) => c.firstName)).toEqual(["Cy"]);
  });

  it("is empty when the viewer is the only one who has added anyone", () => {
    expect(groupWideByOwner([contact("a", ME, "You", "Mine")], ME)).toEqual([]);
  });

  it("falls back to a generic label when the owner has no name on file", () => {
    const groups = groupWideByOwner([contact("a", OTHER, "", "Ana")], ME);
    expect(groups[0]?.ownerName).toBe("Member");
  });
});
