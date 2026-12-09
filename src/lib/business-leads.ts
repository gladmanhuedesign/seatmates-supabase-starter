import { z } from 'zod';
export const PEOPLE_COUNTS = ['1–25', '26–100', '101–500', '500+'] as const;
export const AUDIENCES = ['Employees', 'Clients', 'Both'] as const;
export const businessLeadSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(100),
  email: z.string().trim().toLowerCase().email('Enter a valid work email').max(200),
  company: z.string().trim().min(1, 'Enter your company').max(150),
  role: z.string().trim().max(100).default(''),
  teams_seats: z.string().trim().min(1, 'Tell us about your teams and seats').max(1000),
  people_count: z.enum(PEOPLE_COUNTS), audience: z.enum(AUDIENCES),
  notes: z.string().trim().max(2000).default(''), website: z.string().max(200).default(''),
});
export type BusinessLeadInput = z.infer<typeof businessLeadSchema>;
export type BusinessLeadRow = Omit<BusinessLeadInput, 'website'> & { id: string; created_at: string };
export function businessLeadsCsv(rows: readonly BusinessLeadRow[]) {
  const cell = (value: string) => `"${(/^[=+@\-\t\r]/.test(value) ? "'" : '') + value.replace(/"/g, '""')}"`;
  return '\uFEFF' + [['Name','Work email','Company','Role','Teams and seats','People','Audience','Notes','Created at'], ...rows.map(r => [r.name,r.email,r.company,r.role,r.teams_seats,r.people_count,r.audience,r.notes,r.created_at])].map(row => row.map(cell).join(',')).join('\r\n');
}
export function downloadBusinessLeads(rows: readonly BusinessLeadRow[]) {
  const url = URL.createObjectURL(new Blob([businessLeadsCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = 'rowbird-business-leads.csv';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
