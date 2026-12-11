# StudyTree&trade;

A universal interactive learning platform for STEM, languages, and the arts.

**[studytree.org](https://studytree.org)**

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://assets.studytree.org/screenshots/landing-desktop-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://assets.studytree.org/screenshots/landing-desktop-light.png" />
    <img alt="StudyTree landing page" src="https://assets.studytree.org/screenshots/landing-desktop-light.png" width="100%" />
  </picture>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://assets.studytree.org/screenshots/learn-desktop-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://assets.studytree.org/screenshots/learn-desktop-light.png" />
    <img alt="StudyTree Learner Home (/learn)" src="https://assets.studytree.org/screenshots/learn-desktop-light.png" width="100%" />
  </picture>
</p>

<details>
<summary>More screenshots (Mobile &amp; Auth views, auto-switching Light/Dark)</summary>
<br />

| Landing (Mobile) | Learner Home (Mobile) |
| :---: | :---: |
| <picture><source media="(prefers-color-scheme: dark)" srcset="https://assets.studytree.org/screenshots/landing-mobile-dark.png" /><source media="(prefers-color-scheme: light)" srcset="https://assets.studytree.org/screenshots/landing-mobile-light.png" /><img alt="StudyTree landing page on mobile" src="https://assets.studytree.org/screenshots/landing-mobile-light.png" width="280" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="https://assets.studytree.org/screenshots/learn-mobile-dark.png" /><source media="(prefers-color-scheme: light)" srcset="https://assets.studytree.org/screenshots/learn-mobile-light.png" /><img alt="StudyTree Learner Home on mobile" src="https://assets.studytree.org/screenshots/learn-mobile-light.png" width="280" /></picture> |

| Sign In (`/login`) | Sign Up (`/signup`) |
| :---: | :---: |
| <picture><source media="(prefers-color-scheme: dark)" srcset="https://assets.studytree.org/screenshots/login-desktop-dark.png" /><source media="(prefers-color-scheme: light)" srcset="https://assets.studytree.org/screenshots/login-desktop-light.png" /><img alt="StudyTree login page" src="https://assets.studytree.org/screenshots/login-desktop-light.png" width="100%" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="https://assets.studytree.org/screenshots/signup-desktop-dark.png" /><source media="(prefers-color-scheme: light)" srcset="https://assets.studytree.org/screenshots/signup-desktop-light.png" /><img alt="StudyTree signup page" src="https://assets.studytree.org/screenshots/signup-desktop-light.png" width="100%" /></picture> |

</details>

---

## Table of Contents

- [Overview](#overview)
- [Monorepo Structure](#monorepo-structure)
- [Getting Started](#getting-started)
- [Contributing](#contributing)
- [Licensing](#licensing)

---

## Overview

StudyTree is an open-source educational platform built for structured, interactive mastery from early childhood fundamentals through graduate-level STEM, languages, and the arts.

- **Zero-paid-runtime core:** Deterministic interactive exercises running on Cloudflare Workers + Turso/libSQL with zero mandatory LLM or paid runtime API costs.
- **Per-user isolated tenant DBs (`TenantDbRouter`):** Privacy-by-design multi-tenant architecture with minor-safe defaults, additive 6-role pure TS6 RBAC, prefixed UUIDv7 IDs, and single-drop GDPR Art. 17 erasure.
- **Open curriculum (`CC BY-SA 4.0`) + `AGPLv3` app:** Structured prerequisite progression from Early Childhood to Graduate STEM, backed by an open codebase and open educational content.

## Monorepo Structure

```text
studytree/
|-- apps/
|   |-- web/           # SvelteKit 3.5, Svelte 5, TS6, Drizzle/Turso, Better Auth, Cloudflare Workers
|   `-- mobile/        # (planned) Flutter client
|-- curriculum/        # CC BY-SA 4.0 curriculum notes & lesson modules (Stage 1 Math in review)
|-- assets/            # (planned) Official branding assets (UI screenshots hosted on assets.studytree.org)
`-- LICENSES/          # License texts (AGPL-3.0-only, CC-BY-SA-4.0)
```

## Getting Started

**Prerequisites:** Node.js `>= 26` (Active LTS) and a local SQLite file (`file:local.db`) or Turso database.

```bash
cd apps/web
npm install
cp .env.example .env       # Set DATABASE_URL="file:local.db" and a 32+ char BETTER_AUTH_SECRET
npm run db:push            # Push Control Plane schema (user, session, roles, audit log, tenant registry)
npm run dev                # Start the local SvelteKit dev server
```

### Useful Commands (`apps/web`)

- `npm run verify` -- Run full local quality gate (`check`, Prettier + ESLint `lint`, server Vitest suite, and Cloudflare Worker `build`).
- `npm run auth:bootstrap-admin -- --email you@example.com` -- Promote an existing signed-up account to `admin` via CLI.
- `npm run screenshots` -- Capture Light/Dark desktop, mobile, auth, `github-social.png` (`1280x640`), and `og-image.png` (`1200x630`) PNGs into gitignored `apps/web/.screenshots/` (defaults to `https://studytree.org`; pass `--url=http://localhost:5173` or use `npm run screenshots:interactive` to pick routes from `/sitemap.xml`).

## Contributing

Pull requests are welcome! By submitting a pull request, you agree that code contributions are licensed under GNU AGPLv3 and curriculum contributions under CC BY-SA 4.0.

## Licensing

This repository uses multiple licenses:

- **Codebase (`apps/`):** [GNU AGPLv3](LICENSE.md)
- **Curriculum (`curriculum/`):** [CC BY-SA 4.0](LICENSE.md)
- **Branding (`assets/branding/`):** All Rights Reserved (Quaint Studios LLC)

See [LICENSE.md](LICENSE.md) for complete details.
