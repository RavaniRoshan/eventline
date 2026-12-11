export interface DocLink {
  href: string;
  label: string;
}

export interface DocSection {
  title: string;
  items: DocLink[];
}

export const docsNav: DocSection[] = [
  {
    title: 'Start here',
    items: [
      { href: '/docs', label: 'Introduction' },
      { href: '/docs/getting-started', label: 'Getting started' },
    ],
  },
  {
    title: 'The system',
    items: [
      { href: '/docs/architecture', label: 'Architecture' },
      { href: '/docs/transactions', label: 'Booking transactions' },
      { href: '/docs/api', label: 'API reference' },
    ],
  },
  {
    title: 'Craft',
    items: [
      { href: '/docs/testing', label: 'Testing' },
      { href: '/docs/design', label: 'Design system' },
      { href: '/docs/decisions', label: 'Decisions' },
    ],
  },
];

export function flatDocs(): DocLink[] {
  return docsNav.flatMap((section) => section.items);
}

export function normaliseDocPath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed === '' ? '/docs' : trimmed;
}
