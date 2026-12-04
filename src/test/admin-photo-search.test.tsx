import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const mocks = vi.hoisted(() => ({ search: vi.fn(), choose: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/stadium-photo-admin.functions', () => ({ searchStadiumPhotos: mocks.search, chooseStadiumPhoto: mocks.choose }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { AdminPhotoSearch } from '@/components/admin-photo-search';
describe('admin photo search selection', () => {
  it('searches, previews, and confirms the selected interior photo', async () => {
    mocks.search.mockResolvedValue({ results: [{ title: 'File:Arena interior.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Arena.jpg', credit: 'Photographer', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', source: 'https://commons.wikimedia.org/wiki/File:Arena.jpg', width: 1920, height: 1080 }], nextOffset: null });
    mocks.choose.mockResolvedValue({ ok: true });
    const close = vi.fn();
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AdminPhotoSearch teamName="Detroit Red Wings" view="interior" venue="Little Caesars Arena" onClose={close} /></QueryClientProvider>);
    fireEvent.click(screen.getByRole('button', { name: /^Search$/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Preview photo' }));
    expect(mocks.choose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Use this photo' }));
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(mocks.search).toHaveBeenCalledWith({ data: { query: 'Little Caesars Arena interior', offset: 0 } });
    expect(mocks.choose).toHaveBeenCalledWith({ data: { teamName: 'Detroit Red Wings', view: 'interior', title: 'File:Arena interior.jpg', venue: 'Little Caesars Arena' } });
  });
});
