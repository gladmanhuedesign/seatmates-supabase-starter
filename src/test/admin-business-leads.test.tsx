import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const mocks = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/business.functions', () => ({ listBusinessLeads: mocks.list }));
import { AdminBusinessLeads } from '@/components/admin-business-leads';
describe('Admin business CSV', () => {
  it('lists a saved lead and downloads a complete CSV', async () => {
    mocks.list.mockResolvedValue([{ id:'lead',name:'Alex',email:'alex@example.com',company:'Example Co',role:'HR',teams_seats:'4 seats',people_count:'1–25',audience:'Both',notes:'',created_at:'2026-12-09T15:00:00Z' }]);
    const create = vi.fn((_blob: Blob) => 'blob:csv'); const click = vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(() => {});
    Object.defineProperty(URL,'createObjectURL',{ configurable:true,value:create });
    Object.defineProperty(URL,'revokeObjectURL',{ configurable:true,value:vi.fn() });
    render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><AdminBusinessLeads /></QueryClientProvider>);
    expect(await screen.findByText('Example Co · Alex')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Export CSV'}));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(create.mock.calls[0]?.[0]).toBeInstanceOf(Blob);
    expect(mocks.list).toHaveBeenCalledWith({data:{offset:0}});
    click.mockRestore();
  });
});
