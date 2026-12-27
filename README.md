# StudyTree&trade;

A universal interactive learning platform for STEM, languages, and the arts.

**[studytree.org](https://studytree.org)** | **[Open Math Curriculum](https://studytree.org/learn/math)** | **[Stage 1: Subitizing](https://studytree.org/learn/math/subitizing)** | **[Press Kit](https://studytree.org/press)**

[![CI](https://github.com/Quaint-Studios/StudyTree/actions/workflows/ci.yml/badge.svg)](https://github.com/Quaint-Studios/StudyTree/actions/workflows/ci.yml)
[![Code: AGPL-3.0](https://img.shields.io/badge/code-AGPL--3.0-2d7a36.svg)](LICENSE)
[![Curriculum: CC BY-SA 4.0](https://img.shields.io/badge/curriculum-CC%20BY--SA%204.0-2c6e9b.svg)](curriculum/LICENSE)
[![Contributing](https://img.shields.io/badge/contributions-welcome-5c8f3d.svg)](CONTRIBUTING.md)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://assets.studytree.org/press/stills/landing-desktop-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://assets.studytree.org/press/stills/landing-desktop-light.png" />
    <img alt="StudyTree landing page" src="https://assets.studytree.org/press/stills/landing-desktop-light.png" width="100%" />
  </picture>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://assets.studytree.org/screenshots/learn-desktop-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://assets.studytree.org/screenshots/learn-desktop-light.png" />
    <img alt="StudyTree Learner Home (/learn)" src="https://assets.studytree.org/screenshots/learn-desktop-light.png" width="100%" />
  </picture>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://assets.studytree.org/press/stills/subitizing-feedback-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://assets.studytree.org/press/stills/subitizing-desktop-light.png" />
    <img alt="StudyTree Stage 1 Subitizing interactive math lesson" src="https://assets.studytree.org/press/stills/subitizing-desktop-light.png" width="100%" />
  </picture>
</p>

<details>
<summary>More screenshots (Mobile &amp; Auth views, auto-switching Light/Dark)</summary>
<br />

|                                                                                                                                                                                             Landing (Mobile)                                                                                                                                                                                              |                                                                                                                                                                                        Learner Home (Mobile)                                                                                                                                                                                        |
| :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
| <picture><source media="(prefers-color-scheme: dark)" srcset="https://assets.studytree.org/screenshots/landing-mobile-dark.png" /><source media="(prefers-color-scheme: light)" srcset="https://assets.studytree.org/screenshots/landing-mobile-light.png" /><img alt="StudyTree landing page on mobile" src="https://assets.studytree.org/screenshots/landing-mobile-light.png" width="280" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="https://assets.studytree.org/screenshots/learn-mobile-dark.png" /><source media="(prefers-color-scheme: light)" srcset="https://assets.studytree.org/screenshots/learn-mobile-light.png" /><img alt="StudyTree Learner Home on mobile" src="https://assets.studytree.org/screenshots/learn-mobile-light.png" width="280" /></picture> |

|                                                                                                                                                                                     Sign In (`/login`)                                                                                                                                                                                      |                                                                                                                                                                                       Sign Up (`/signup`)                                                                                                                                                                                       |
| :-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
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
- **Per-user isolated tenant DBs (`TenantDbRouter`):** Privacy-by-design multi-tenant architecture pairing a lean Control Plane DB with isolated per-user Tenant DBs, minor-safe defaults, additive 6-role pure TS6 RBAC, prefixed UUIDv7 IDs, and single-drop GDPR Art. 17 erasure.
- **Open curriculum (`CC-BY-SA-4.0` + `CC0-1.0` sample code/data) + `AGPL-3.0-only` app:** Structured prerequisite progression from Early Childhood to Graduate STEM, backed by an open codebase and open educational content.

### Live Curriculum

- **[Open Mathematics Roadmap](https://studytree.org/learn/math):** 77 structured open course guides from Pre-K through graduate mathematics with prerequisite maps and server-rendered KaTeX.
- **[Stage 1: Subitizing](https://studytree.org/learn/math/subitizing):** 4 free interactive early numeracy lessons (no login, ads, or tracking):
  - [Flash & Five-Frames (1 to 8)](https://studytree.org/learn/math/subitizing/flash-and-five-frames)
  - [Seeing 5 as Parts](https://studytree.org/learn/math/subitizing/seeing-five-as-parts)
  - [Building 6 to 10 on a Ten-Frame](https://studytree.org/learn/math/subitizing/building-six-to-ten-ten-frame)
  - [Parts That Make the Same Whole](https://studytree.org/learn/math/subitizing/parts-that-make-the-same-whole)

## Monorepo Structure

```text
studytree/
|-- apps/
|   |-- web/           # SvelteKit 3.5, Svelte 5, TS6, Drizzle/Turso, Better Auth, Cloudflare Workers
|   `-- mobile/        # (planned) Flutter client
|-- curriculum/        # CC-BY-SA-4.0 curriculum notes & lesson modules (CC0-1.0 sample code/data; includes curriculum/LICENSE)
|-- LICENSES/          # Full license texts (AGPL-3.0-only, CC-BY-SA-4.0, CC0-1.0, LicenseRef-StudyTree-Branding)
|-- LICENSE            # Primary codebase license (AGPL-3.0-only)
|-- NOTICE.md          # Multi-license scope & Quaint Studios LLC trademark reservation
`-- REUSE.toml         # Machine-readable SPDX directory and asset license map
```

## Getting Started

**Prerequisites:** Node.js `>= 26` (Active LTS) and a local SQLite file (`file:local.db`) or Turso database.

```bash
cd apps/web
npm install
cp .env.example .env       # Set DATABASE_URL="file:local.db" and a 32+ char BETTER_AUTH_SECRET
npm run db:sync            # Sync the Control Plane database schema (per-user Tenant DBs provision automatically on demand)
npm run dev                # Start the local SvelteKit dev server
```

### Useful Commands (`apps/web`)

- `npm run db:sync`: Apply additive Control Plane schema sync (`--dry-run` supported).
- `npm run verify`: Run full local quality gate (`check`, Prettier + ESLint `lint`, server Vitest suite, and Cloudflare Worker `build`).
- `npm run auth:bootstrap-admin -- --email you@example.com`: Promote an existing signed-up account to `admin` via CLI.
- `npm run press-kit:build`: Single-source media generator for README stills, **[studytree.org/press](https://studytree.org/press)** brand marks and silent UI loops, OpenGraph/social cards, and PWA icons into gitignored `apps/web/.press-kit/` (defaults to `https://studytree.org`; pass `--url=http://localhost:5173` or use `npm run press-kit:interactive` to customize modes, themes, and formats).

## Contributing

Pull requests are welcome, and no Contributor License Agreement (CLA) is required. See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup and verification commands. By submitting a pull request, you agree to inbound=outbound licensing: application code contributions in `apps/` are licensed under `AGPL-3.0-only`, curriculum contributions in `curriculum/` are licensed under `CC-BY-SA-4.0`, and sample code snippets or public-domain datasets inside lessons are dedicated under `CC0-1.0`.

## Licensing

This repository uses directory-scoped licenses (mapped for automated SPDX scanners in [REUSE.toml](REUSE.toml)):

- **Codebase (`apps/`, including planned `apps/mobile/`):** [GNU AGPLv3 (`AGPL-3.0-only`)](LICENSE)
- **Curriculum (`curriculum/`):** [CC BY-SA 4.0 (`CC-BY-SA-4.0`)](curriculum/LICENSE); sample code snippets and public-domain datasets inside lessons are dedicated under `CC0-1.0`
- **Branding and trademarks (`assets/branding/`, `apps/web/static/favicon.*`):** [All Rights Reserved (Quaint Studios LLC)](LICENSES/LicenseRef-StudyTree-Branding.txt)

See [NOTICE.md](NOTICE.md) for complete multi-license and trademark details.
