# eat-right

A phone-first, local-only PWA for logging meals against a weekly points budget. Nothing is built yet.

## Start here

Read `docs/specs/mvp-handoff.md` in full before doing anything. It is the complete spec for the MVP, written for an agent working with nobody available to answer questions. `docs/specs/design-reference.html` shows the four main screens.

## Rules that always apply

The handoff explains the reasons for each of these.

- Local only: no backend, accounts, sync or analytics, and no requests to other origins at runtime.
- No calories, grams or macros anywhere. Logging stays one tap on a four-level scale.
- Neutral tone: no red, no guilt wording, and nothing that rewards eating less.
- Work only inside this folder. Commit locally; don't push, add remotes or deploy.
- Record choices the spec doesn't cover in `docs/decisions.md`.
