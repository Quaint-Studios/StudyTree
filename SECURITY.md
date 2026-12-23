# Security Policy

StudyTree (`studytree.org`) is operated by Quaint Studios LLC. If you find a security vulnerability in the site or open-source codebase, report it privately so we can investigate and fix it before details become public.

## Reporting a vulnerability

Use [GitHub Private Vulnerability Reporting](https://github.com/Quaint-Studios/StudyTree/security/advisories/new) as the primary channel.

If you cannot use GitHub advisories, email [privacy@studytree.org](mailto:privacy@studytree.org) with "Security report" in the subject line.

Do not post exploit details or suspected vulnerabilities in public GitHub issues or pull requests.

## Scope

This policy covers:

- The `studytree.org` web application
- Authentication, session handling, and family account boundaries
- The open-source `apps/web` codebase in this repository

For privacy requests, data-rights notices, child-data inquiries, or suspected unauthorized access to your account, email [privacy@studytree.org](mailto:privacy@studytree.org) or see our Privacy Policy at [studytree.org/privacy](https://studytree.org/privacy).

## What to include

A clear report helps us verify and fix the issue quickly. When possible, include:

- The affected URL, route, or file path
- Step-by-step reproduction instructions or a minimal proof of concept
- What you expected to happen, what happened instead, and the potential security impact
- Any suggested fix or patch, if you have one

## Disclosure guidelines

- We aim to acknowledge new reports within 3 business days and share progress updates while we investigate and prepare a fix.
- Test only against accounts you own or against a local copy of the application. Do not access, alter, or delete other users' accounts or data.
- Do not run automated denial-of-service scans, high-volume load tests, spam, or social engineering against `studytree.org` or its maintainers.
- Give us reasonable time to remediate a confirmed vulnerability before publishing details.
- StudyTree does not currently run a paid bug bounty program. With your permission, we are glad to credit you in the published security advisory once a fix ships.
