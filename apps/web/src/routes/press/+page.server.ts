import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/**
 * Redirects legacy ?tab=social and ?tab=media links on /press to their
 * dedicated canonical routes with HTTP 308 while returning cleanly for
 * missing or unrecognized query values.
 */
export const load: PageServerLoad = ({ url }) => {
  const tab = url.searchParams.get('tab')?.trim().toLowerCase();
  if (tab === 'social') {
    redirect(308, '/press/social');
  }
  if (tab === 'media') {
    redirect(308, '/press/media');
  }
  return {};
};
