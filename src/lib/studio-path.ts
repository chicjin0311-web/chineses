import { newJournalPath } from './journal';

export function studioPath(value?: string | null) {
  if (!value) return '/studio';
  try {
    const url = new URL(value, 'https://studio.invalid');
    if (url.origin !== 'https://studio.invalid' || url.pathname !== '/studio') return '/studio';
    const slug = url.searchParams.get('slug');
    if (slug && /^[a-z0-9][a-z0-9-]{0,99}$/.test(slug)) return `/studio?slug=${slug}`;
    return url.searchParams.get('new') === 'journal' ? newJournalPath : '/studio';
  } catch {
    return '/studio';
  }
}
