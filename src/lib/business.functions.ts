import { z } from 'zod';
import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { businessLeadSchema, type BusinessLeadRow } from './business-leads';

export const submitBusinessLead = createServerFn({ method: 'POST' })
  .inputValidator(input => businessLeadSchema.parse(input))
  .handler(async ({ data }) => {
    if (data.website) return { saved: true };
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const { website: _website, ...lead } = data;
    const { data: row, error } = await db.from('business_leads').insert(lead).select('id').single();
    if (error || !row) throw new Error('Couldn’t save your request. Please try again.');
    // Fail closed: dev, preview and arbitrary hosts never send real emails.
    const host = new URL(getRequest().url).hostname;
    if (host === 'rowbird.app' || host === 'www.rowbird.app' || host === 'seatmates-supabase-starter.lovable.app') {
      try {
        const [{ sendEmail }, { renderEmail, businessConfirmationEmail, businessLeadOwnerEmail }] = await Promise.all([import('./email.server'), import('./email-templates.server')]);
        await Promise.all([
          sendEmail({ to: lead.email, ...renderEmail(businessConfirmationEmail(lead.name)), label: 'business-confirmation', idempotencyKey: `business-confirmation-${row.id}` }),
          sendEmail({ to: 'dan.j.corcoran@gmail.com', ...renderEmail(businessLeadOwnerEmail(lead)), label: 'business-lead', idempotencyKey: `business-lead-${row.id}` }),
        ]);
      } catch { console.error('[business] email unavailable; lead saved'); }
    }
    return { saved: true };
  });

export const listBusinessLeads = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ offset: z.number().int().min(0).max(1_000_000).default(0) }).parse(input))
  .handler(async ({ context, data: input }): Promise<BusinessLeadRow[]> => {
    const { data: role, error: roleError } = await context.supabase.from('user_roles')
      .select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle();
    if (roleError || role?.role !== 'admin') throw new Error('This area is only for Rowbird admins.');
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const { data, error } = await db.from('business_leads').select('id,name,email,company,role,teams_seats,people_count,audience,notes,created_at').order('created_at', { ascending: false }).order('id').range(input.offset, input.offset + 499);
    if (error) throw new Error('Couldn’t load business leads.');
    return (data ?? []).map(row => ({ ...businessLeadSchema.omit({ website: true }).parse(row), id: row.id, created_at: row.created_at }));
  });
