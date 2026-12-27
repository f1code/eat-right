# MVP report

Built: all ten steps of section 12. The app logs meals, tracks weekly points and holds, suggests recipes from the kitchen, hands prompts to an AI app, backs up and restores, and works offline as a PWA.

## Section 13

| # | Item | Result | Proof |
|---|---|---|---|
| 1 | Install, build, test, preview | Verified | `npm ci`, `npm run build`, `npm test` in a clean copy; browser tests run against `vite preview` |
| 2 | On-plan meal in two taps | Verified | `App.test.tsx`, `e2e/app.spec.ts` |
| 3 | Demo Thursday and the section 5 table | Verified | `domain.test.ts`; `App.test.tsx` "shows the section 5 row", "shows an overspent week plainly" |
| 4 | Monday: last week editable, new week full | Verified | `App.test.tsx` "keeps last week viewable and editable on Monday" |
| 5 | Right prompt through share or clipboard | Verified, except a real share sheet | `cook.test.ts` compares with the spec text; `App.test.tsx` "AI handoff"; `e2e/app.spec.ts` reads the real clipboard. `navigator.share` is a test double |
| 6 | Demo pantry matches | Verified | `cook.test.ts`, `App.test.tsx` "lists the demo matches in order" |
| 7 | Export, erase, import | Verified | `db.test.ts`, `App.test.tsx`, `e2e/app.spec.ts` with real files |
| 8 | Offline, no other origins | Verified in Chrome | `e2e/app.spec.ts` |
| 9 | Matches the design reference | Verified in Chrome | `e2e/reference.spec.ts`: position and size within 2px; font, colour, border and radius exact |
| 10 | No calorie, weight or macro figure | Verified | `e2e/app.spec.ts` scans every screen; prompts only ask the AI not to count them, as the spec words it |

## Not verified

- Any real phone, iPhone Safari, or installing to a home screen.
- A real share sheet.

## Decisions

See `decisions.md`.

## Differs from the spec

- Your own recipe is out of reach when it doesn't match the kitchen: section 7 lists only matches on Cook. It opens right after saving; later, put its ingredients in stock to find it. A list of your own recipes would fix this.
- Commits: one commit holds all screens and one holds PWA and docs, instead of one per build step.
- After you remove an ingredient with a keyboard, focus leaves the chip; the next Tab continues from there.

## Git

Work is on `mvp`. The scaffold commit first landed on local `main`, because the repository gained its first commit and remote during the build. Local `main` is back at `2ea84eb`, equal to `origin/main`. Nothing was pushed.
