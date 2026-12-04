import { z } from "zod";
import { colorsFor } from "./team-colors";

const hexColor = z.string().trim().regex(/^#[0-9a-f]{6}$/i, "Enter a six-digit hex color, such as #CE2028").transform((v) => v.toUpperCase());

export const teamColorEditSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), leagueId: z.number().int(), code: z.string().min(1), primary: hexColor, secondary: hexColor,
    pillBorder: hexColor.nullable().optional(), pillBackground: hexColor.nullable().optional(), pillText: hexColor.nullable().optional() }),
  z.object({ action: z.literal("restore"), leagueId: z.number().int(), code: z.string().min(1) }),
]);

export type TeamColorEdit = z.input<typeof teamColorEditSchema>;

export function paletteForEdit(input: TeamColorEdit) {
  const data = teamColorEditSchema.parse(input);
  const original = colorsFor(data.leagueId, data.code);
  if (!original) throw new Error("Unknown team");
  return data.action === "restore"
    ? { ...original, customized: false }
    : { primary: data.primary, secondary: data.secondary, customized: true,
      ...(data.pillBorder !== undefined || data.pillBackground !== undefined || data.pillText !== undefined
        ? { pill: { border: data.pillBorder ?? null, background: data.pillBackground ?? null, text: data.pillText ?? null } } : {}) };
}