import { ORIGIN } from '$app/env/private';
import {
  buildSitemapXml,
  getPublicSitemapRoutes,
  normalizeOrigin,
} from '#lib/domain/seo/sitemap.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => {
  const origin = normalizeOrigin(ORIGIN, url.origin);
  const xml = buildSitemapXml(origin, getPublicSitemapRoutes());
  return new Response(xml, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
};
