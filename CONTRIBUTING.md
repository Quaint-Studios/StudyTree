# Contributing to StudyTree

Thanks for contributing to StudyTree. Web application code and tests live under `apps/web`, and open educational materials live under `curriculum/`.

## License boundaries

This repository uses different licenses depending on the directory, as detailed in [NOTICE.md](NOTICE.md) and [REUSE.toml](REUSE.toml).

- `apps/` is licensed under `AGPL-3.0-only` (see root [LICENSE](LICENSE)).
- `curriculum/` is licensed under `CC-BY-SA-4.0` (see [curriculum/LICENSE](curriculum/LICENSE)). Sample code snippets inside lessons, along with datasets, schemas, or templates marked as public domain, are dedicated under `CC0-1.0`.
- `assets/branding/` and official icons (`apps/web/static/favicon.*`) are All Rights Reserved by Quaint Studios LLC (see [LICENSES/LicenseRef-StudyTree-Branding.txt](LICENSES/LicenseRef-StudyTree-Branding.txt)). Do not modify or redistribute official branding assets without maintainer approval.

No separate Contributor License Agreement (CLA) is required. By submitting a pull request, you agree to inbound=outbound licensing: contributions in `apps/` are licensed under `AGPL-3.0-only`, contributions in `curriculum/` are licensed under `CC-BY-SA-4.0`, and lesson sample code or public-domain schemas and datasets are dedicated under `CC0-1.0`.

## Local setup

You need Node.js `>=26.0.0` (pinned in `apps/web/.node-version`). All web app commands run from `apps/web`:

```bash
cd apps/web
npm ci
cp .env.example .env
```

Edit `.env` for local development by setting `DATABASE_URL="file:local.db"` and a random 32+ character value for `BETTER_AUTH_SECRET`. Then initialize the local database schema and start the dev server:

```bash
npm run db:sync
npm run dev
```

## Verification

Before opening a pull request, run these checks inside `apps/web`:

```bash
npm run format
npm run build
npm run check
npm run lint
npx vitest run --project server
npx vitest run --project client
```

On a fresh clone, run `npm run build` before `npm run check` so Wrangler and Paraglide generate their local type files first. The `client` Vitest project runs in headless Chromium through Playwright; install the browser once with `npm run test:e2e:install` if it is not already on your machine.

## Pull request expectations

Keep pull requests small and focused on one change so they are straightforward to review.

- Use LF line endings and end every text file with a single trailing newline.
- Stick to plain ASCII in application code, scripts, and technical documentation, and avoid emojis. Unicode is reserved for curriculum pedagogy and non-English translations where the subject matter needs it.
- Never commit secrets, API tokens, or `.env` files.
- Every pull request requires human maintainer review before merge.

## Security issues

Do not open a public issue or pull request for security vulnerabilities. Follow the private reporting process in [SECURITY.md](SECURITY.md).
