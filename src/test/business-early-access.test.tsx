import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BUSINESS_EARLY_ACCESS } from '@/content/business';
import { BusinessEarlyAccess } from '@/components/business-early-access';

describe('Business early access section', () => {
  it('invites companies to shape the product with a heading and three cards', () => {
    render(<BusinessEarlyAccess />);
    expect(screen.getByRole('heading', { level: 2, name: "We're still building. Help shape what comes next." })).toBeInTheDocument();
    expect(screen.getByText("Rowbird for Business is in early access. The core of the app is live today, and we're adding company features with a small group of design partners. Join now and you'll get a direct line to the founder, a real say in what we build next, and a locked founding-customer price.")).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)).toEqual([
      'Tell us how you give out seats',
      'Try features first',
      "Vote on what's next",
    ]);
    expect(BUSINESS_EARLY_ACCESS.cards).toHaveLength(3);
  });

  it('lists the roadmap tags as a plain list of six items', () => {
    render(<BusinessEarlyAccess />);
    const tags = screen.getByRole('list', { name: 'On the roadmap' });
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    expect(tags.textContent).toBe('ApprovalsAuto-releaseClient holdsGame-day check-inUsage reportFair Play rules');
  });

  it('offers a button that scrolls to the waitlist form', () => {
    render(<BusinessEarlyAccess />);
    expect(screen.getByRole('link', { name: 'Join and help shape it' })).toHaveAttribute('href', '#waitlist');
  });

  it('promises no dates and no prices', () => {
    render(<BusinessEarlyAccess />);
    const text = screen.getByRole('region', { name: "We're still building. Help shape what comes next." }).textContent ?? '';
    expect(text).not.toMatch(/\$\s?\d/);
    expect(text).not.toMatch(/\b(20\d{2}|Q[1-4]|January|February|March|April|May|June|July|August|September|October|November|December)\b/);
  });
});
