import { GUIDE_SCREENS } from '@/content/guides/screens';
export function BusinessScreen({ name, caption, eager = false }: { name: string; caption: string; eager?: boolean }) {
  const screen = GUIDE_SCREENS[name]; if (!screen?.image) return null;
  const mobile = name !== 'desktop-live-draft';
  return <figure className={mobile ? 'mx-auto w-full max-w-[280px]' : 'w-full'}>
    <div className={mobile ? 'overflow-hidden rounded-[24px] border border-border bg-background p-1 shadow-card' : 'overflow-hidden rounded-lg border bg-card shadow-card'}>
      {!mobile && <div aria-hidden="true" className="flex gap-1.5 border-b px-3 py-2.5">{[0,1,2].map(n => <span key={n} className="size-2 rounded-full bg-muted-foreground/50" />)}</div>}
      <img src={screen.image} width={screen.width} height={screen.height} alt={caption} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} className={mobile ? 'block h-auto w-full rounded-[20px]' : 'block h-auto w-full'} />
    </div><figcaption className="mt-3 text-center font-mono text-xs leading-5 text-muted-foreground">{caption}</figcaption>
  </figure>;
}
