import { z } from "zod";
import { GUIDE_TEMPLATE_SOURCE } from "@/content/guides";

export const guideTemplateRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(200),
  team: z.string().trim().max(80).optional(),
  wants_updates: z.boolean(),
  source: z.literal(GUIDE_TEMPLATE_SOURCE),
  website: z.string().max(200).optional(),
});

export type GuideTemplateRequestInput = z.infer<typeof guideTemplateRequestSchema>;
export type GuideTemplateRequestRow = {
  id: string;
  email: string;
  team: string | null;
  wantsUpdates: boolean;
  source: string;
  createdAt: string;
};

function csvCell(value: string | boolean | null): string {
  const text = value === null ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function guideRequestsCsv(rows: readonly GuideTemplateRequestRow[]): string {
  const lines = ["Email,Team,Wants updates,Source,Requested at"];
  for (const row of rows) {
    lines.push([row.email, row.team, row.wantsUpdates ? "Yes" : "No", row.source, row.createdAt].map(csvCell).join(","));
  }
  return `\uFEFF${lines.join("\r\n")}`;
}

export function downloadGuideRequestsCsv(rows: readonly GuideTemplateRequestRow[]) {
  const blob = new Blob([guideRequestsCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "rowbird-template-requests.csv";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
