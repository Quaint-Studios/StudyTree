## Summary

<!-- Briefly describe what this pull request changes and why. -->

## License boundaries

Confirm that every changed file respects the directory licenses in [LICENSE](https://github.com/Quaint-Studios/StudyTree/blob/main/LICENSE), [curriculum/LICENSE](https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/LICENSE), [NOTICE.md](https://github.com/Quaint-Studios/StudyTree/blob/main/NOTICE.md), and [REUSE.toml](https://github.com/Quaint-Studios/StudyTree/blob/main/REUSE.toml):

- [ ] Code changes under `apps/` are contributed under `AGPL-3.0-only`
- [ ] Curriculum changes under `curriculum/` are contributed under `CC-BY-SA-4.0` (with lesson sample code and public-domain schemas or datasets under `CC0-1.0`)
- [ ] No unauthorized additions or edits to `assets/branding/`

## Local verification

Check the commands you ran in `apps/web` (leave unchecked any that do not apply):

- [ ] `npm run check`
- [ ] `npm run lint`
- [ ] `npx vitest run --project server`
- [ ] `npx vitest run --project client`
- [ ] `npm run build`
