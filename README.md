# eat-right

A phone-first web app (PWA) for eating well without feeling deprived.

- Log a meal in one tap on a four-level scale, from "On plan" to "Big one".
- Spend a weekly points budget on treats and extras instead of counting calories.
- Get cooking ideas from the ingredients in your kitchen.
- Everything stays on the device: no account, no sync, no server.

## Status

MVP built. `docs/report.md` lists what was checked and how.

## Run, test, build

Needs Node 22.12 or later.

```
npm install
npm run dev        # development server; Settings has "Load demo data"
npm test           # unit, storage and component tests
npm run build      # type check, then static files in dist/
npm run preview    # serve dist/
npm run test:e2e   # build, then browser tests; needs Google Chrome installed
```

## Put it on a phone

`npm run build` writes static files to `dist/`. Any static host works, at any path. Phones install the app and run it offline only over HTTPS. Then: Chrome on Android, "Install app"; Safari on iPhone, Share, "Add to Home Screen".

A push to `main` tests, builds and publishes the app to GitHub Pages at https://eatright.f1code.com (`.github/workflows/pages.yml`). Phones store data per address: export a backup before changing the domain.

## Backup

The browser on the device holds the only copy of the data. Settings, "Export backup" downloads all of it as one JSON file. "Import backup" checks a file, asks, then replaces everything on the device with it. Today shows a note when 20 or more meals exist and 30 days have passed without an export.

## Layout

| Path | What it is |
|---|---|
| `docs/specs/mvp-handoff.md` | The MVP spec and implementation handoff |
| `docs/specs/design-reference.html` | The four main screens as static HTML, with sample data |
| `docs/report.md` | What was built and verified |
| `src/domain/` | Pure rules: weeks, points, matching, prompts |
| `src/db/` | Dexie schema, reads and writes, backup, demo data |
| `src/features/` | One file per screen |
| `src/ui/` | Shared components and hooks |
| `src/data/` | Starter recipes |
| `src/styles/` | Design tokens and styles |
| `e2e/` | Browser tests against the built app |
| `docs/decisions.md` | Choices made during the build that the spec doesn't cover |
| `AGENTS.md` | Entry point for coding agents |
