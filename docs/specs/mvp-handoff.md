# eat-right: MVP implementation handoff

You are building the first working version of **eat-right**, a phone-first web app that helps one person eat well without feeling deprived. This document was written by the assistant who designed the app with its owner, and it holds everything that has been decided. You have no other context, so it is meant to be complete.

**Assume nobody is available to answer questions while you work.** Every place where a question could come up has a default below. Section 15 says what to do when you find a gap or hit a blocker.

A second file sits next to this one in `docs/specs/`: `design-reference.html`. It shows the four main screens as static HTML at 390 x 844 with sample data. Read it before you write any UI. If it is missing, build from sections 7 and 9, which describe the same screens, and say so in your report.

## 1. What the app is

The owner wants to do three things from their phone:

1. Log meals with almost no effort.
2. Get ideas for what to cook from the ingredients they have.
3. Manage a weekly "points" budget for fun food and overeating, so that treats are planned for instead of forbidden.

The idea that shapes everything: **the budget is weekly, not daily, and it counts points, not calories.** Every meal is rated on a four-step scale with one tap. A heavy Saturday draws from the week's pool instead of "failing" a day.

Two jobs are handed to an AI: judging how big a meal was, and suggesting what to cook. The app does not call any AI service. It writes a prompt and passes it to whatever AI app the user already has (section 8).

## 2. Constraints and principles

These are firm. Each has a reason, so you can apply it to cases this document doesn't cover.

- **Local only.** No backend, no accounts, no sync, no analytics. All data lives in the browser on the device. The owner chose this for privacy and simplicity.
- **No network at runtime.** After the app has loaded, it makes no requests to other origins. Fonts are bundled. This keeps it working offline and keeps the privacy promise true.
- **Phone first, delivered as a PWA.** Installable on Android (Chrome) and iPhone (Safari, Add to Home Screen). Works fully offline after the first load.
- **Logging is high level.** No calories, grams, macros or portion sizes anywhere in the app or in the prompts. The owner explicitly wants logging to be "very easy and high level". A normal meal must be loggable in two taps.
- **No guilt.** The app never uses red, warnings, streaks, or words like "bad", "cheat" or "failed". Going over budget is shown plainly and neutrally.
- **Never reward eating less.** A light meal scores 0, never negative. Points can't be earned back, and an overspent week leaves no debt for the next one. The reason: the app must not nudge anyone into skipping meals to "afford" a treat.
- **English UI.** Weekday and month names in English, dates written day first ("14 Dec"). Weeks start on Monday.

## 3. How you're working

### Where

- The project lives in `~/scratch/eat-right`. When this was written it was a git repository with no commits, holding only the two spec files in `docs/specs/` and four starter files: `README.md`, `AGENTS.md`, `.gitignore` and `docs/decisions.md`. The starter files are yours to extend. Leave the spec files as they are.
- The state may have changed since, so look before you start: list the files, run `git status` and `git log`.
- If the repository has commits by then, create a branch called `mvp` from the current HEAD and do all your work there, leaving the existing branch untouched. If it still has none, work on the default branch.
- Never delete or overwrite anything else you find there, and never rewrite history. If unexpected files are in the way of this build (for example another app scaffold), leave them where they are, build under `app/` instead of the repository root, and say so in your report.

### Boundaries

- Work only inside the project folder. Don't install anything globally or change files elsewhere on the machine.
- Commit locally in small, clearly described steps. Don't push, add remotes or deploy. Hosting is the owner's decision. If git refuses to commit because no identity is configured, don't invent one: leave the work uncommitted and say so in your report.
- The only network use is installing packages from the npm registry and, if you choose to, a headless browser for testing. Keep that browser download inside the project folder if you can (Playwright supports this through `PLAYWRIGHT_BROWSERS_PATH`). The app itself calls nothing.
- You need Node (a current LTS) and npm. If they are missing or installs fail, that is a blocker (section 15).

### Running without a person

- Use non-interactive commands. Scaffolding tools ask questions when a folder isn't empty, and this one isn't: scaffold in a temporary subfolder and move the files, or write the config by hand. Pass `--yes` to `npx`. Decline any telemetry prompt.
- Run tests once (`vitest run`), not in watch mode.
- Stop every dev or preview server you start before you finish.

## 4. Stack

These are defaults chosen for a small offline PWA. If the repository already has a working setup with different tools, keep it and note the difference.

- **Vite + React + TypeScript** (strict mode).
- **Dexie** over IndexedDB for storage, with `dexie-react-hooks` for live queries. Not `localStorage`: it is small, synchronous and easier for browsers to evict.
- **vite-plugin-pwa** for the manifest and service worker (precache the whole app shell). If it turns out to be unmaintained or incompatible when you install it, write a small service worker with Workbox instead.
- **React Router with hash routing**, and Vite `base: './'`, so the built app works from any static host or sub-path without server rewrites.
- **Plain CSS** with custom properties for the tokens in section 9 (CSS modules are fine). No UI kit: the design is small and specific.
- **Fonts self-hosted** (for example the `@fontsource` packages for Inter and Space Grotesk).
- **Vitest + React Testing Library**, with `fake-indexeddb` for storage tests.

Use current stable versions of everything; don't pin versions from memory.

Suggested layout:

```
src/domain/     pure logic: weeks, points, matching, prompts (no React, no DB, no clock)
src/db/         Dexie schema, repositories, backup import/export, demo seed
src/features/   today/ log/ week/ cook/ settings/
src/ui/         PipBar, PointsPill, TabBar, Toast, shared buttons
src/data/       starterRecipes.ts
src/styles/     tokens.css, base.css
```

Keep `src/domain` pure. Functions take the current date as an argument instead of reading the clock, which makes the rules below easy to test.

## 5. The points rules

### Levels

| Level | Label | Shown description | Points |
|---|---|---|---|
| 0 | On plan | A normal, everyday meal | 0 |
| 1 | A little extra | Bigger portion, dessert or a drink | 1 |
| 2 | Treat | Pizza, burger, takeaway | 2 |
| 3 | Big one | A feast or a night out | 3 |

One scale covers both "fun food" and "ate too much". The owner confirmed this.

### Weeks and budget

- A week runs Monday 00:00 to Sunday 23:59 in the device's local time. Identify a week by its Monday as `YYYY-MM-DD`.
- Store dates as local `YYYY-MM-DD` strings, never as UTC timestamps, so a late-night meal doesn't land on the wrong day.
- The budget `B` is a whole number of points per week. Default 12, adjustable in Settings from 1 to 30.
- Each week remembers the budget it had. Changing the budget in Settings updates the default and the current week, and leaves past weeks alone. A past week with no stored budget uses the current default.
- A new week starts with the full budget. Nothing carries over, in either direction.

### Holds

A hold reserves points for a planned occasion ("Dinner out on Saturday") so the number the user sees as free already accounts for it.

- A hold has a date, a number of points (1 to 9) and an optional label. At most one hold per day.
- Holds can be created or edited only for today or a later day in the current week. Holds on days that have passed are not shown and count for nothing.
- Points logged on the hold's day use up the hold first.
- If the day passes with part of the hold unused, the rest returns to the free pool.

### The calculation

For a week with budget `B`, given `today`:

```
S (spent)  = sum of points of all entries dated in the week
remaining(hold) = 0                                          if hold.date < today
                = max(0, hold.points - points logged on hold.date)   otherwise
H (held)   = sum of remaining(hold) over the week's holds
F (free)   = B - S - H
```

`F` can be negative. Then the week is "over by `-F`". For weeks before the current one, `H` is 0.

A hold value `p` for a day is valid when it is between 1 and 9, it is larger than the points already logged that day (so at least one point is still held), and saving it leaves `F` at 0 or more. Work out the valid values by running the calculation with the candidate hold in place of any existing hold for that day. If no value is valid, disable the control and say "No free points to hold this week."

### Worked examples (use these as tests)

Budget 12. Logged: Tuesday pizza (+2), Wednesday dessert (+1), Thursday cookie (+1), plus several level 0 meals. Hold: Saturday, 3 points.

| Situation | S | H | F |
|---|---|---|---|
| Thursday, as above | 4 | 3 | 5 |
| Saturday, after logging a +2 dinner | 6 | 1 | 5 |
| Saturday, after logging +4 in total that day | 8 | 0 | 4 |
| Sunday, when Saturday ended at +2 | 6 | 0 | 6 |
| Any day, with 14 points logged and no holds | 14 | 0 | -2 (over by 2) |
| The following Monday | 0 | 0 | 12 |

On the Thursday above, the valid hold values for Friday are 1 to 5, and for Saturday (editing the existing hold) 1 to 8.

### The pip bar

The bar has `B` pips, left to right: spent pips (grey), then free pips (solid teal), then held pips (teal outline). Clamp to `B` pips. When the week is over budget, all pips are grey and the overage appears only as text. Pips share the width equally; for budgets above 20, narrow the gap between them from 4px to 2px.

## 6. Data model

```ts
type Level = 0 | 1 | 2 | 3;
type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

interface Entry      { id: string; date: string; slot: Slot; level: Level; name: string; createdAt: number }
interface Hold       { id: string; date: string; points: number; label: string }
interface WeekRecord { weekStart: string; budget: number }
interface PantryItem { name: string; inStock: boolean; addedAt: number }
interface Recipe     { id: string; name: string; ingredients: string[]; level: Level; note: string; source: 'starter' | 'mine' }
// settings (key/value): budget, handoffMethod ('share' | 'copy'), lastExportAt, introDismissed
```

- `Entry.name` is optional (empty string when not given). An unnamed entry is displayed with its level label, for example "A little extra".
- Ingredient names are normalised: trimmed, lower case. Display them with a capital first letter.
- Starter recipes live in code with stable ids (`starter:chicken-rice-bowl`). Only the user's own recipes are stored in the database.
- Give the Dexie schema a version number from the start, and write the backup format (Settings, in section 7) with a `schemaVersion` field.
- After the first entry is saved, call `navigator.storage.persist()` where it exists, so the browser is less likely to evict the data.

**Demo data.** Write a `seedDemoData(today)` helper that loads the sample shown in the design reference, relative to a given Thursday: the section 5 week (with Thursday's breakfast "Yoghurt and fruit", lunch "Chicken wrap" and snack "Cookie", Tuesday's "Pizza", Wednesday's "Dessert", an on-plan Monday, and a 3-point Saturday hold labelled "Dinner out"), a pantry of eggs, spinach, rice, chicken, tomatoes and feta, and one user recipe, "Spinach and feta omelette" (eggs, spinach, feta; level 0). Use it in tests and for screenshots. Expose it in the UI only in development builds.

## 7. Screens

The design reference shows Today, Log a meal, Week and Cook. Match its layout, spacing, colours and type. Two things in it are illustration, not defaults: all names and numbers are sample data, and the Log screen shows "Treat" selected only to demonstrate the selected style.

Screens that are not in the reference (Day, recipe detail and form, hold form, Settings) should use the same components and visual language. So should small controls this section asks for that the reference doesn't draw, such as the week arrows and the pantry "Edit" control.

The tab bar (Today, Week, Cook) shows on those three screens only. Log, Settings and the forms are full-screen with a Cancel or Back link.

Routes: `#/` Today, `#/day/:date`, `#/log` (new; accepts `date`, `slot`, `name`, `level` as query parameters), `#/log/:id` (edit), `#/week`, `#/week/:weekStart`, `#/cook`, `#/recipe/:id`, `#/recipe/new`, `#/recipe/:id/edit`, `#/settings`.

Toasts appear above the tab bar and dismiss themselves after about four seconds.

### Today (`#/`)

- Header: today's weekday in small text, "This week" as the title, and a settings button that opens Settings.
- Points card: the big number is `F` with "points left" and "of {B} this week". Below it the pip bar, then a legend: "{S} spent", "{F} free", and when `H` > 0 "{H} held for {Weekday}" (or "{H} held" if there are several holds).
- One summary sentence chosen from `F`:

| F | Sentence |
|---|---|
| 6 or more | Plenty of room this week. |
| 3 to 5 | Room for a treat and a little extra. |
| 2 | Room for one treat. |
| 1 | Room for a little extra. |
| 0 | All points used or held. On-plan meals from here. |
| below 0 | Over by {n}. The week resets on Monday, and nothing carries over. |

- When `F` is below 0, the big number shows the overage in the normal text colour with "points over", and the legend leaves out "free". No red.
- "Today" list: today's entries in the order they were logged, each showing its slot, its name, and either "On plan" (level 0) or a "+N" pill. After them, a placeholder row for each of breakfast, lunch and dinner that has no entry yet: "Not logged yet" with a "Log it" link that opens Log with that slot. Tapping an entry opens it for editing.
- "Log a meal" opens Log. "Quick +1" immediately adds a snack entry at level 1 for today and shows a toast, "Added +1", with an Undo action.
- First run only: a dismissible card, "You have 12 points a week for extras and treats. You can change that in Settings."
- Recompute "today" when the app becomes visible again, so the screen is right after midnight or a week change.

### Log a meal (`#/log`, `#/log/:id`)

- "Which meal?": Breakfast, Lunch, Dinner, Snack. Default from the time of day (before 10:30 breakfast, before 15:00 lunch, before 17:00 snack, otherwise dinner) unless a slot was passed in.
- "How was it?": the four levels as large buttons with their description and points. **Level 0 is preselected**, so a normal meal is two taps: Log a meal, Save.
- "Not sure? Ask my AI": hands off the rating prompt (section 8).
- "What was it? Optional": a text field, 60 characters at most. Under it, up to three chips with the most recent distinct meal names from the last 60 days. Tapping one fills in the name and the level it had last time.
- Footer line, computed by running the section 5 calculation for the entry's week with the draft entry included: "Leaves you {F} of {B} points for the week", or "Puts you {n} over for the week". For an entry in an earlier week, end the sentence with "for that week".
- Save writes the entry and returns to where the user came from. Cancel discards.
- Edit mode: the title is "Edit meal" and a Delete action appears. Confirm deletion inline ("Delete this meal?" Yes / No), not with a browser dialog.
- The date defaults to today, or to the date passed in from a Day view. Entries can't be logged on future days.

### Week (`#/week`)

- Header: "Resets Monday" above "Your week". For an earlier week, "Week of 14 Dec" with no line above it. Small previous and next arrow buttons beside the title move between weeks; next is disabled on the current week.
- Summary card: "{S} of {B} points spent", "{F} free, {H} held" (or "{n} over"), and the pip bar.
- Seven rows, Monday to Sunday. Each has the weekday, a note and the day's total:
  - Note: the names of that day's entries that cost points (two at most, then "+{n} more"); "All on plan" if every entry is level 0; "Nothing logged" for a past day or today without entries; "Nothing planned" for a future day; the hold's label (default "Held") for a day with a hold.
  - Total: a "+N" pill, or a plain "0" when there are entries and none cost points. A day whose hold has points remaining shows an outlined "{n} held" badge.
  - Today's weekday is in the accent colour and its note ends with "· today".
  - Tapping a row opens that day.
- "Hold points for a plan" (current week only) opens a small form: day (today to Sunday), points, optional label.
- Footer note: "Go over? The week still resets on Monday. Nothing carries over."

### Day (`#/day/:date`)

The same list as Today's lower half for any date: entries (tap to edit), placeholder rows for past days and today, and "Log a meal" with the date filled in. Today and future days in the current week also show the day's hold with Edit and Remove, or a "Hold points" action when there is none. Future days show no entries or placeholders.

### Cook (`#/cook`)

- Header: "{F} points left this week" (or "{n} over this week") above "What can I cook?".
- "In your kitchen": the pantry as chips. Tapping a chip toggles whether it is in stock (in stock looks selected). "+ Add" opens an inline field that suggests names from the ingredient vocabulary (every ingredient used by any recipe) and also accepts new ones. An "Edit" control next to the heading switches the chips into a mode where tapping removes them.
- A two-way switch: "On plan" (level 0 recipes) and "Worth the points" (level 1 and above).
- Results: recipes where at least two ingredients are in stock and at most two are missing. Oil, salt, pepper and water count as always available, and recipes don't list them. Sort by fewest missing, then the user's own recipes before starter ones, then by name. Show 20 at most.
  - Each card: the name; "You have all {n} ingredients" in the accent colour, or "You have {x} of {n} · missing {a}, {b}"; "One of your meals" or "Recipe"; and "On plan" or a "+N" pill.
  - Tapping a card opens the recipe.
- "Ask my AI for more ideas": hands off the cooking prompt (section 8), using the current tab as the mode.
- "Add your own": opens the recipe form.
- Empty states: "Add what's in your kitchen to get ideas." when the pantry is empty; "Nothing matches yet. Add more ingredients, or ask your AI." when nothing matches.

### Recipe (`#/recipe/:id`) and recipe form

- Detail: name, level label and points, the ingredient list with each marked as in stock or missing, and the note if there is one. Actions: "Log this meal" (opens Log with the name and level filled in), "Ask my AI how to make it" (section 8), and for the user's own recipes Edit and Delete. Starter recipes are read-only.
- Form: name, ingredients (comma-separated, shown as chips), level (the same four options), optional note. Recipes deliberately have no method text: the AI supplies that.

### Settings (`#/settings`)

- **Weekly points**: a stepper from 1 to 30, with a line explaining that it applies from this week on.
- **AI handoff**: "Share sheet" or "Copy to clipboard". Default to share where `navigator.share` exists.
- **Your data**: "Export backup" downloads `eat-right-backup-YYYY-MM-DD.json` containing `{ app: 'eat-right', schemaVersion, exportedAt, data }`, where `data` holds every table. "Import backup" checks the file and replaces all data after an inline confirmation; a file with the wrong `app`, a newer `schemaVersion` or missing tables is refused with "This file isn't an eat-right backup this version can read." "Erase all data" needs a two-step inline confirmation.
- A line stating "Your data stays on this device," and whether storage is protected (`navigator.storage.persisted()`).
- The app version.

Because there is no sync, the backup is the only safety net. If there are 20 or more entries and no export in the last 30 days, show a dismissible note on Today: "No backup in 30 days. You can export one in Settings."

## 8. AI handoff

The app builds a prompt and hands it over. It never sends anything itself.

```
handoff(text):
  if the setting is 'share' and navigator.share exists: navigator.share({ text })
      (ignore the error when the user cancels; on any other failure fall back to copy)
  otherwise: copy to the clipboard and show a toast
```

For copying, use the clipboard API; if it is unavailable, fall back to a temporary text area and `document.execCommand('copy')`; if that fails too, show the prompt in a selectable text box so the user can copy it by hand.

Copy toasts: on Log, "Copied. Paste it into your AI app and add a photo." On Cook, "Copied with your kitchen list and points left. Paste it into your AI app." On a recipe, "Copied. Paste it into your AI app."

Build the prompts with pure functions in `src/domain` and cover them with tests. Use these texts as written; the parts in braces are filled in.

### Prompt 1: rate a meal

```
I use a simple weekly points system to keep my eating on track, and I'd like your help rating one meal.

The scale:
0 = On plan: a normal, everyday meal in a sensible portion.
1 = A little extra: a bigger portion than usual, or a dessert, or a drink with calories.
2 = Treat: clearly indulgent food, such as pizza, a burger with fries, or takeaway.
3 = Big one: a feast or a night out, with several indulgent things together.

Judge the whole meal against a normal balanced meal, looking at both what it is and how much there is. Please don't estimate calories or grams. If it sits between two levels, pick one and tell me it was close.

The meal: {Slot}{, "name" if one was typed}. I'll attach a photo or describe it below. If I haven't given you either, ask me for one.

Please answer like this:
Level: <0, 1, 2 or 3> (<name of the level>)
Why: <one sentence>
```

Example of the filled line: `The meal: Dinner, "Pizza night". I'll attach a photo or describe it below.`

### Prompt 2: what to cook

```
Help me decide what to cook. I use a simple weekly points system to keep my eating on track:
0 = On plan: a normal, everyday meal in a sensible portion.
1 = A little extra: a bigger portion than usual, or a dessert, or a drink with calories.
2 = Treat: clearly indulgent food, such as pizza, a burger with fries, or takeaway.
3 = Big one: a feast or a night out.

In my kitchen: {in-stock ingredients, comma-separated}.
I also have basics like oil, salt, pepper and common spices.

{mode line}

Suggest 3 meals I can make mostly from what I have. For each one, give:
- the name and its level on my scale
- anything I'd need to buy (ideally nothing, two items at most)
- the method in a few short steps

Keep them realistic for a normal evening, and please don't count calories. I may add photos of my fridge or more details below.
```

Mode line:

- "On plan" tab: `I want an on-plan meal (level 0).`
- "Worth the points" tab with `F` of 1 or more: `I have {F} points left this week and I'd like something more fun, costing at most {min(F, 3)}.`
- "Worth the points" tab with `F` of 0 or less: `I have no points left this week, so keep to on-plan meals (level 0) that still feel like a treat.`

If the pantry has nothing in stock, replace the "In my kitchen" line with `I haven't listed my ingredients yet. I'll tell you what I have below.`

### Prompt 3: how to make a recipe

```
How do I make {recipe name}?

I have: {this recipe's ingredients that are in stock}.
I'm missing: {missing ingredients}. Suggest a swap if there's an easy one.
I also have basics like oil, salt, pepper and common spices.

Give me quantities for 2 servings and the method in a few short steps. Keep it an everyday meal in a sensible portion. Please don't count calories.
```

Leave out the "I'm missing" line when nothing is missing, the "I have" line when nothing is in stock, and the "Keep it an everyday meal in a sensible portion." sentence unless the recipe is level 0.

## 9. Design

Take measurements from the design reference. The tokens:

| Role | Value |
|---|---|
| Page background | `#F3F4EF` |
| Surface (cards, tab bar, inputs) | `#FFFFFF` |
| Text | `#16211C` |
| Secondary text | `#55615A` |
| Divider | `#E1E4DD` |
| Control border, spent pip | `#C9CEC6` |
| Input border | `#8A948D` |
| Accent (primary actions, selection, free points) | `#0F6B5C` |
| Accent hover | `#0B5246` |
| Accent tint (selected background, held pip fill) | `#E3F1EC` |
| Points text | `#9A430B` |
| Points tint (the "+N" pill) | `#F8E8DB` |

- **Colour meaning**: teal is what the user has and what they can do. Orange marks a cost in points. Grey is spent. Keep to that, and never add red.
- **Type**: Space Grotesk 700 for screen titles (28/34) and big numbers (64/64 on Today, 20 in the level buttons). Inter 400, 500 and 600 for everything else, at 12/16, 13/18, 14/20, 15/20, 16/22 and 17/22.
- **Shape**: cards 20px radius, list cards 16, buttons 14, small buttons 12, chips and pills fully round, pips 4.
- **Spacing**: 20px screen gutter; card padding 20; gaps of 8, 10, 12, 14 and 16.
- **Sizes**: every tap target at least 44px tall. Primary buttons 52, secondary 48, tab bar 64 plus the bottom safe-area inset.
- **Layout**: design for 390px wide. Content column 480px at most, centred on larger screens. Use `100dvh` and `env(safe-area-inset-*)`.
- **Icons**: inline stroke SVG, 2px stroke, as in the reference. No emoji.
- **Accessibility**: real `<button>`, `<a>`, `<input>` and `<label>` elements; `aria-pressed` on toggles; `aria-current` on the active tab; visible focus outlines; toasts as `role="status"`; honour `prefers-reduced-motion`. The colour pairs above already meet WCAG AA.

The reference loads its fonts from a CDN for convenience. The app must bundle them.

## 10. Starter recipes

Write about 30 simple everyday recipes in `src/data/starterRecipes.ts`: a name, three to six ingredients, and a level. About 20 at level 0, about 7 at level 1, about 3 at level 2. No method text.

- Use common supermarket ingredients and keep to one shared vocabulary of roughly 40 ingredient names, so pantry matching works. Use one spelling per ingredient, in the form a person would type on a chip ("eggs", "tomatoes", "spring onion").
- Include a good share of vegetarian dishes.
- Don't list oil, salt, pepper or water.
- Include these two, which the tests use: Chicken rice bowl (chicken, rice, spinach, tomatoes, lime; level 0) and Tomato egg fried rice (rice, eggs, tomatoes, spring onion; level 0).

## 11. PWA

- Manifest: `name` and `short_name` "eat-right", `display: standalone`, `start_url` and `scope` `./`, theme and background colour `#F3F4EF`.
- Icons: 192, 512, a 512 maskable icon, a 180 apple-touch-icon and an SVG favicon. Draw something simple in the app's language, for example a short row of white pips on the accent teal. Commit the image files.
- Precache the whole app so it opens offline. Let the service worker update itself; the new version can take effect on the next launch.
- Add the iOS meta tags needed for a clean standalone launch.

## 12. Build order

Work through these in order. Finish each one with the build and tests passing and a commit, so that stopping at any point leaves something that runs.

1. Scaffold, tokens, fonts, the tab bar shell with three empty screens.
2. Domain logic with its unit tests: weeks, the points calculation, hold validation.
3. Storage: schema, repositories, the demo seed.
4. Today and Log a meal, including edit, delete and Quick +1.
5. Week, Day and holds.
6. Cook: pantry, starter recipes, matching, recipe detail and form.
7. AI handoff: the three prompts, share and copy.
8. Settings: budget, handoff method, backup export and import, erase.
9. PWA: manifest, icons, service worker, offline.
10. Checks from section 13, the README, the report.

## 13. Tests, checks and definition of done

Unit tests (in `src/domain`): the section 5 worked examples and hold values; week boundaries, including Sunday to Monday and weeks containing a daylight-saving change; recipe matching and sort order; the three prompt builders in each mode. Storage tests: saving and reading entries, and an export, erase, import round trip. One component test for the two-tap logging flow.

The MVP is done when:

1. `npm install`, `npm run build` and `npm test` all succeed with no type errors, and `npm run preview` serves the built app.
2. From Today, logging an on-plan meal takes two taps.
3. With the demo data and the clock set to that Thursday, Today shows 5 points left, 4 spent and 3 held for Saturday, and each other row of the section 5 table holds.
4. On a Monday, the previous week is still viewable and editable, and the new week starts full.
5. Each "Ask my AI" action produces the right prompt through the share sheet or the clipboard.
6. With the demo pantry, the "On plan" tab includes Spinach and feta omelette ("You have all 3 ingredients", "One of your meals"), Chicken rice bowl ("You have 4 of 5 · missing lime") and Tomato egg fried rice ("You have 3 of 4 · missing spring onion"), in the order the sort rule gives. Other starter recipes may appear among them.
7. Export, erase, import restores the same data.
8. The built app loads and works with the network off after one visit, and makes no requests to other origins.
9. At 390 x 844 with the demo data, the four main screens have the same structure, colours, type and sizes as the design reference, with no clipped or overlapping content. Differences that follow from this document are expected: Log opens with "On plan" selected, and Cook lists more recipes.
10. No calorie, weight or macro figure appears anywhere.

**Checking in a browser.** Items 8 and 9 need a real browser. If you can run a headless one (Playwright as a dev dependency, or an installed Chrome), script it against `npm run preview`: pin the clock to a Thursday, load the demo data, take a screenshot of each main screen at 390 x 844 and compare it with the reference, record every request and confirm they are all same-origin, then switch the browser offline and reload. If you can't run a browser, don't treat that as a blocker and don't claim those items: list them in your report as not verified.

Also extend the existing `README.md`: update its status and layout, and add how to run, test and build; that the output is static files which need HTTPS hosting to be installable on a phone; how backup works.

## 14. Out of scope

Don't build these. Several were considered and deferred on purpose.

- Accounts, sync, a backend, analytics, notifications.
- Direct calls to any AI service, API keys, or on-device models.
- Reading an AI's answer back into the app, and a saved "standing instructions" prompt.
- Calories, macros, weights, barcode scanning, photos stored in the app.
- Charts and multi-week trends (the data is kept; the views come later).
- Dark mode, other languages, a configurable week start.
- Deployment and hosting.

## 15. Gaps, blockers and the report

**Gaps.** When this document doesn't cover something, pick the simplest option that fits the principles in section 2, add one line to the existing `docs/decisions.md` saying what you chose and why, and keep going. Do the same if two parts of this document disagree: the principles in section 2 win, then the rules in section 5, then the rest.

**Blockers.** Stop only if continuing would mean breaking a constraint in section 2, deleting or overwriting work that was already in the repository, or acting outside the boundaries in section 3, or if the tools you need can't be installed. When you stop, commit what works, and write what blocked you and what the owner needs to decide in `docs/report.md`.

**Report.** When you finish, write `docs/report.md` and repeat it as your final message: what you built, which section 13 items you verified and how, which you could not verify, the decisions you made on your own, and anything that doesn't meet this document.
