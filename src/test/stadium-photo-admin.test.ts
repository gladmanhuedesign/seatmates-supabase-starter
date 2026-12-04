import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ role: vi.fn(), from: vi.fn(), userFrom: vi.fn(), check: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (handler: unknown) => handler }; return chain;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock('@/lib/stadium-photo-library.server', () => ({ checkTeamPhotos: mocks.check }));
import { manageStadiumPhoto, listAdminStadiumPhotos, uploadStadiumPhoto, searchStadiumPhotos, chooseStadiumPhoto } from '@/lib/stadium-photo-admin.functions';
const context = { userId: 'test-member', supabase: { from: mocks.userFrom } };
type Handler = (args: { context: typeof context; data: { teamName: string; view: 'interior'; action: 'check' } }) => Promise<unknown>;
describe('stadium photo admin access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const roles = { select: () => roles, eq: () => roles, maybeSingle: mocks.role };
    mocks.userFrom.mockReturnValue(roles);
    mocks.role.mockResolvedValue({ data: null, error: null });
  });
  it.each([listAdminStadiumPhotos, manageStadiumPhoto, uploadStadiumPhoto, searchStadiumPhotos, chooseStadiumPhoto])('denies non-admins before accessing stored photos', async (fn) => {
    await expect((fn as unknown as Handler)({ context, data: { teamName: 'Detroit Red Wings', view: 'interior', action: 'check' } })).rejects.toThrow('Only Rowbird admins');
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.check).not.toHaveBeenCalled();
  });
  it('does not trust an admin result when role lookup fails', async () => {
    mocks.role.mockResolvedValue({ data: { role: 'admin' }, error: new Error('Offline') });
    await expect((manageStadiumPhoto as unknown as Handler)({ context, data: { teamName: 'Detroit Red Wings', view: 'interior', action: 'check' } })).rejects.toThrow('Only Rowbird admins');
    expect(mocks.from).not.toHaveBeenCalled();
  });
});