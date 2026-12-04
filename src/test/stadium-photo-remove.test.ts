import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ role: vi.fn(), upsert: vi.fn(), from: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => { const chain = { middleware: () => chain, inputValidator: () => chain, handler: (h: unknown) => h }; return chain; } }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: mocks.from } }));
import { manageStadiumPhoto } from '@/lib/stadium-photo-admin.functions';
const roles = { select: () => roles, eq: () => roles, maybeSingle: mocks.role };
const context = { userId:'admin', supabase: { from: () => roles } };
const handler = manageStadiumPhoto as unknown as (input: { context: typeof context; data: { teamName: string; view:'interior'|'exterior'; action:'remove' } }) => Promise<unknown>;
describe('interior-only removal', () => {
  beforeEach(() => {
    vi.clearAllMocks(); mocks.role.mockResolvedValue({ data: {role:'admin'}, error:null }); mocks.upsert.mockResolvedValue({error:null});
    const team = { select: () => team, eq: () => team, limit: async () => ({data:[{id:'team'}],error:null}) };
    mocks.from.mockImplementation((table: string) => table === 'teams' ? team : {upsert:mocks.upsert});
  });
  it('clears the interior and leaves a pinned default marker instead of deleting the row', async () => {
    await handler({context,data:{teamName:'Detroit Red Wings',view:'interior',action:'remove'}});
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({team_name:'Detroit Red Wings',view_type:'interior',storage_path:null,pinned:true,candidate:null}),{onConflict:'team_name,view_type'});
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
  });
  it('refuses exterior removal', async () => {
    await expect(handler({context,data:{teamName:'Detroit Red Wings',view:'exterior',action:'remove'}})).rejects.toThrow('Only interior photos');
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it('refuses non-admin removal before privileged reads or writes', async () => {
    mocks.role.mockResolvedValue({data:null,error:null});
    await expect(handler({context,data:{teamName:'Detroit Red Wings',view:'interior',action:'remove'}})).rejects.toThrow('Only Rowbird admins');
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
