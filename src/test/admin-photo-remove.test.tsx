import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const mocks = vi.hoisted(() => ({ list: vi.fn(), manage: vi.fn(), removed:false }));
vi.mock('@tanstack/react-start', () => ({useServerFn: (fn: unknown) => fn}));
vi.mock('@/lib/stadium-photo-admin.functions', () => ({ listAdminStadiumPhotos:mocks.list, manageStadiumPhoto:mocks.manage, uploadStadiumPhoto:vi.fn() }));
vi.mock('@/components/admin-photo-search', () => ({AdminPhotoSearch:()=>null}));
vi.mock('@/components/admin-team-colors', () => ({ TeamColorRow: () => null }));
vi.mock('sonner', () => ({toast:{success:vi.fn(),error:vi.fn()}}));
import { AdminStadiumPhotos } from '@/components/admin-stadium-photos';
it('confirms interior removal and reads back the default without changing the exterior', async () => {
  mocks.list.mockImplementation(async () => ({teams:[{name:'Detroit Red Wings',league_id:57}], photos:[
    {team_name:'Detroit Red Wings',view_type:'exterior',storage_path:'outside.jpg',credit:'Photographer',license:'CC BY 4.0',source:'',license_url:''},
    {team_name:'Detroit Red Wings',view_type:'interior',storage_path:mocks.removed?null:'inside.jpg',credit:'Photographer',license:'CC BY 4.0',source:'',license_url:'',pinned:mocks.removed},
  ]}));
  mocks.manage.mockImplementation(async () => {mocks.removed=true;return {ok:true};});
  render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><AdminStadiumPhotos /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole('button',{name:/^Remove$/}));
  expect(mocks.manage).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Remove photo'}));
  await waitFor(()=>expect(screen.getByAltText('Detroit Red Wings default interior')).toBeTruthy());
  expect(mocks.manage).toHaveBeenCalledWith({data:{teamName:'Detroit Red Wings',view:'interior',action:'remove'}});
  expect(screen.getByAltText('Detroit Red Wings exterior').getAttribute('src')).toContain('outside.jpg');
});
