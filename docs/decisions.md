# Decisions

Choices made during the build that `docs/specs/mvp-handoff.md` doesn't cover. One line each: what was chosen and why.

- Hold form has its own route, `#/hold?date=`: forms are full-screen, and the phone's Back button then closes it.
- Cook keeps its tab in the URL (`?show=worth-it`), so Back from a recipe returns to the same tab.
- Week row with both a hold and meals that cost points shows the meal names; otherwise the hold's label wins over "All on plan".
- "1 point left", not "1 points left", on screens. Prompts keep the spec's exact text.
- Past weeks without a stored budget use the current default, as specified; the app stores a week's budget the first time it opens in that week.
- Dismissing the backup note hides it for 30 days (setting `backupNoteDismissedAt`): it should return while the risk remains.
- The first-run card shows until dismissed and gives the actual budget.
- Below 800px of height, Log tightens its spacing and moves "Ask my AI" beside "How was it?": Safari's bars left the text field under the Save button.
- Meal date is not editable. Log fixes it when the form opens, so a meal logged across midnight keeps its day, and shows it when it isn't today.
- Saving a new recipe opens it, since Cook only lists recipes that match the kitchen.
- Recipe form drops oil, salt, pepper and water, and says so.
- Restore checks every row, not just the envelope: one bad row could stop a screen from loading.
- Export records its own date inside the file, so a restored device doesn't ask for a new backup.
- Ids come from time plus random digits: `crypto.randomUUID` is missing without HTTPS, for example on a LAN preview.
- Service worker updates without reloading the page, so an open form keeps its contents.
- Fonts include the Latin subset only; other scripts use the system font.
- Ingredient suggestions use a native `<datalist>`.
- Browser tests use the installed Chrome, which avoids a browser download.
- Icon: the owner chose a bowl with three points above it, one orange (`#E08A4A`, used only in the icon) for a planned treat.
- Displayed name is "Eat Right" (owner's choice; the spec says "eat-right"). The database name, backup marker and backup filename stay `eat-right` so existing data and backups keep working.
- Week starts on Monday or Sunday, chosen in Settings (owner's choice; the spec fixes Monday and excludes the setting). Default Monday. The phone's language is a poor guide to the week start, so the app doesn't guess.
- Changing the week start moves each past week's budget to the week sharing six days with it. The current week takes the default budget. A hold that lands in the next week returns when that week starts.
- Dates follow the phone's language for order only ("27 Dec" or "Dec 27"); names stay English (owner's choice; the spec fixes day first).
