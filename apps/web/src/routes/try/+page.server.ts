import type { PageServerLoad } from './$types';

export const _TRY_ROBOTS_HEADER = 'noindex, nofollow, noarchive, nosnippet';

export function _createTryLoad() {
  return ({ setHeaders }: { readonly setHeaders: (headers: Record<string, string>) => void }) => {
    setHeaders({
      'X-Robots-Tag': _TRY_ROBOTS_HEADER,
      'Referrer-Policy': 'same-origin',
    });
    return {};
  };
}

export const load: PageServerLoad = _createTryLoad();
