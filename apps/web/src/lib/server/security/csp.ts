import type { Config } from '@sveltejs/kit/vite';

export type StudyTreeCspConfig = NonNullable<Config['csp']>;
export type StudyTreeCspDirectives = NonNullable<StudyTreeCspConfig['directives']>;

export const CSP_ASSETS_ORIGIN = 'https://assets.studytree.org';
export const CSP_PLAUSIBLE_ORIGIN = 'https://plausible.quaintstudios.com';
export const PLAUSIBLE_INIT_SCRIPT_PATH = '/plausible-init.js';
export const NON_HTML_CSP_HEADER_VALUE = "default-src 'none'; frame-ancestors 'none'";

/**
 * Enforcing Content Security Policy directives aligned with StudyTree's runtime
 * origins. SvelteKit appends a per-request cryptographic nonce to script-src
 * when mode is set to 'nonce', while style-src retains 'unsafe-inline' for
 * Svelte layout and CSS custom property styles.
 */
export const CSP_DIRECTIVES: StudyTreeCspDirectives = {
  'default-src': ['self'],
  'base-uri': ['self'],
  'object-src': ['none'],
  'frame-src': ['none'],
  'frame-ancestors': ['none'],
  'form-action': ['self'],
  'manifest-src': ['self'],
  'script-src': ['self', CSP_PLAUSIBLE_ORIGIN],
  'style-src': ['self', 'unsafe-inline'],
  'img-src': ['self', 'data:', CSP_ASSETS_ORIGIN],
  'media-src': ['self', CSP_ASSETS_ORIGIN],
  'font-src': ['self', 'data:'],
  'connect-src': ['self', CSP_PLAUSIBLE_ORIGIN],
};

/**
 * SvelteKit enforcing nonce-based Content Security Policy configuration.
 * upgrade-insecure-requests is intentionally omitted so local HTTP dev and
 * preview work cleanly while Cloudflare enforces HTTPS and HSTS in production.
 */
export const CSP_CONFIG: StudyTreeCspConfig = {
  mode: 'nonce',
  directives: CSP_DIRECTIVES,
};
