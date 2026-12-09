export const BUSINESS_TITLE = 'Manage Company Season Tickets | Rowbird for Business';
export const BUSINESS_DESCRIPTION = 'Give employees a fair shot at company season tickets, hold games for clients, and see which seats get used. Rowbird for Business is in early access.';
export const BUSINESS_FEATURES = [
  { title: 'Fair employee giveaways', text: 'Run a lottery or a draft for each game, set limits per person, and give everyone a fair shot at the big games.', label: 'A fair shot', rows: ['Every home game', 'Lottery or draft', 'Limits per person'] },
  { title: 'Client entertainment', text: "Hold games for clients before they're released to staff. Keep a record of who went, who hosted, and for which account.", label: 'Make room for clients', rows: ['Client games held first', 'Host + account', 'Release the rest to staff'] },
  { title: 'Requests and approvals', text: 'Employees request games in the app. A manager or admin approves in a tap, and everyone can see who has which game.', label: 'Less back and forth', rows: ['Employee request', 'Manager approval', 'Clear game ownership'] },
  { title: 'Usage and ROI reports', text: 'See seats used and wasted by team or department, and export a report for finance.', label: 'Know what got used', rows: ['Seats used', 'Seats left empty', 'Export for finance'] },
];
export const BUSINESS_EARLY_ACCESS = {
  eyebrow: 'Early access',
  heading: "We're still building. Help shape what comes next.",
  body: "Rowbird for Business is in early access. The core of the app is live today, and we're adding company features with a small group of design partners. Join now and you'll get a direct line to the founder, a real say in what we build next, and a locked founding-customer price.",
  cards: [
    { title: 'Tell us how you give out seats', text: "A 20-minute call about your seats, your people and what's painful today." },
    { title: 'Try features first', text: 'Get new features like approvals, client holds and the usage report before anyone else.' },
    { title: "Vote on what's next", text: "Your feedback decides what we build and in what order." },
  ],
  roadmap: ['Approvals', 'Auto-release', 'Client holds', 'Game-day check-in', 'Usage report', 'Fair Play rules'],
};
export const BUSINESS_OG_IMAGE = 'https://rowbird.app/og/rowbird-business.png';
export const BUSINESS_SHARE_META = [
  { property: 'og:image', content: BUSINESS_OG_IMAGE },
  { property: 'og:image:width', content: '1200' },
  { property: 'og:image:height', content: '630' },
  { property: 'og:image:alt', content: 'Rowbird for Business: company season tickets, used by the right people' },
  { name: 'twitter:card', content: 'summary_large_image' },
  { name: 'twitter:image', content: BUSINESS_OG_IMAGE },
];
export const BUSINESS_FAQ = [
  { question: 'What is Rowbird for Business?', answer: "A version of Rowbird for companies that buy season tickets for employees and clients. It's in early access now; join the waitlist to be one of the first companies to use it." },
  { question: 'How do companies usually give out season tickets?', answer: "Most use a first-come email, a rotation, or one person deciding. Those work until the same people keep getting the best games. A lottery or draft with limits per person feels fairer and takes less of anyone's time." },
  { question: 'Can we keep some games for clients?', answer: "Yes, that's the plan: hold games for client entertainment first, then release the rest to employees." },
  { question: 'Does Rowbird replace our ticketing account?', answer: 'No. Your tickets stay in your team account. Rowbird tracks who gets each game; the person who manages the account sends the tickets.' },
  { question: 'How much does it cost?', answer: "We're working on pricing with early-access companies. Join the waitlist and we'll share details." },
  { question: "Who can see our company's games?", answer: 'Only the people you invite.' },
];
export function businessPlainText() {
  return `# Rowbird for Business\nhttps://rowbird.app/business\n\nCompany season tickets, used by the right people.\nEarly-access waitlist for companies managing season tickets for employees and clients. No pricing is available.\n\n## Coming to Rowbird for Business — not built yet\n${BUSINESS_FEATURES.map(f => `${f.title}: ${f.text}`).join('\n')}\n\n## Works today\nRowbird already runs shared season tickets for groups: a whole-season calendar, live draft, offers and trades, and a clear record of who has each game. These are existing group-product features, not company features.\n\n## ${BUSINESS_EARLY_ACCESS.eyebrow}: ${BUSINESS_EARLY_ACCESS.heading}\n${BUSINESS_EARLY_ACCESS.body}\nThese company features are in early access and not built yet.\n${BUSINESS_EARLY_ACCESS.cards.map(c => `- ${c.title}: ${c.text}`).join('\n')}\n\nOn the roadmap (not built yet):\n${BUSINESS_EARLY_ACCESS.roadmap.map(r => `- ${r}`).join('\n')}\n\n## Business waitlist\nJoin at https://rowbird.app/business#waitlist. Business enquiries are private to platform admins.\n\n## FAQ\n${BUSINESS_FAQ.map(f => `${f.question}\n${f.answer}`).join('\n\n')}`;
}
