---
id: H-2027-01-01-plan-a-day
title: Plan a day with one click, and save each change at once
adrs: [ADR-2027-01-01-x5z, ADR-2026-12-25-qth, ADR-2026-12-29-fvt]
skills: [r-plan, r-record, r-develop, r-node, r-review, r-release]
roadmap: [W-2027-01-01-wft]
proposals: []
---

# Plan a day with one click, and save each change at once

## Plan

The owner opens a day from the menu or the week plan with one click, each page of this program saves a change at once without a save button, and the page of a day says when the fridge holds too little, so that it agrees with the shopping list. Out of scope: no new route and no new field in the contract, no change of how the shopping list counts, and no change of the pages of OrgMe itself.

The owner wrote on 2027-01-01 about this program: "to open a day and plan breakfast/lunch/dinner I have to click on "Wochenplan", on a person, then "Tag öffnen" in the dialog box -> too complicated", "in all views changed data should be saved immediately, no extra "Save"-buttons.", and "day planner shows ingredients in fridge, they don't leave shopping list "automagically"".

Cause of the third point, read in the code: the page of a day marks an ingredient with "Im Kühlschrank" when its name is in the fridge, and ignores the amount. The shopping list subtracts amounts, and lists the rest when the fridge holds too little or another meal uses it first. The two pages then contradict each other. An open shopping list also does not load again when the person comes back to it, and a browser can show the old page after the button to go back.

- The menu has the new item "Tag planen". The page `tag` without a query opens today, at the first flat where somebody is, else at the primary flat, else at the first one. Without a person or a flat it shows the step that is missing, as the week plan does. It has buttons for the day before, today, and the day after, and a choice of the flat. The query follows the choice.
- The page of a day shows a checkbox for each person. A click stores the presence at once. A person who is at another flat on that day is named with that flat.
- The week plan has a choice of the flat in each cell, which stores at once, in place of the dialog. One more row has a link for each occupied flat of a day, and one link for a day without anybody. Presence changes go out one after the other, and none is dropped. A flat that is chosen again keeps its trip.
- The page of a day reads the shopping list of its week. An ingredient that is still on the list for that day and flat shows what is missing, apart from what can be brought from another flat. The list does not say which meal a row belongs to, so two meals with the same ingredient show the same text.
- The shopping list and the page of a day load again when the person comes back to the page.
- Saving follows [ADR-2027-01-01-x5z](../adr/ADR-2027-01-01-x5z.md) in the planner and the diary. `FormDialog` and `useAutosave` hold the behaviour, and each form gives the value to store, or null when it is not valid. An ingredients draft of the AI and the groups of an unknown name are written only after the click that accepts them.
- Before the page of a day writes, it reads the meals again and applies only the meals that the person added, changed, or removed. So a recipe that another page planned meanwhile stays. A blank dish and a blank row stay on the screen and are not stored, and a stored dish that is blank now keeps its last state until "Entfernen".
- The diary form sends only the changed fields of one record with the routes of [ADR-2026-12-29-fvt](../adr/ADR-2026-12-29-fvt.md). So two windows and the assistant no longer get `409` for a meal or a day. Only the import still writes the whole file with its revision.
- A stored meal of the diary stays open in its form, with the button "Fertig" that leads to the history. Leaving the tab ends the edit, so that a later meal does not overwrite an old one.
- Edge cases: two changes in quick succession go out one after the other, and the last state wins. A change back to the stored state writes nothing. A page that goes away sends its last change with `keepalive`, and it then does not read first.
- size: large, because more than 20 files change.
- boundary: `useAutosave` owns when a form writes, each form owns what it writes, the server stays as it is, and only `server/planer/shopping.mjs` computes what is missing.
- rule change: [ADR-2027-01-01-x5z](../adr/ADR-2027-01-01-x5z.md), [ADR-2026-12-29-fvt](../adr/ADR-2026-12-29-fvt.md): "in all views changed data should be saved immediately, no extra "Save"-buttons.", 2027-01-01.
- security: no listener, no secret, and no new route. The query of `tag` is checked as before.
- privacy: no new personal data. No text of a form goes to a log.
- ux: the person ticks who is there and types a dish. The empty state names the next step, an error stays beside the form with a button to try again, each control works with the keyboard, and a closed dialog gives the focus back. Texts are German and English.
- api: not HTTP. The UI package gets one more item in `navGroup`; the exports stay.
- observability: a failed write shows in the form. No new log line.
- plan review: `r-reviewer` found eight points. All are in the plan now: an old page of a day would overwrite a planned recipe, a whole diary is too large for `keepalive`, a new meal could be stored twice, a retry after `409` could store an old import, an AI draft would be stored without a click, blank rows would vanish, quick presence clicks would be lost, and the first flat of the page was open in some cases. Two smaller points are in too: a changed link to OrgMe that is changed back, and the README text about conflicts.
- performance: a change writes one record after 600 ms without input, and the page of a day then reads the day and the list again.

## Develop

- `useAutosave` holds one value and one running write. A change during a write goes out after it. `MealEditor` merges its meals with the meals of the file (`mergedMeals`), and the diary forms send `changedFields`.
- r-node: TypeScript files only, no new dependency. `npx tsc`, `npx eslint src`, and the 176 tests under `src` passed during the work.
- Seen in a browser with the demo data: with 2 eggs in the fridge and 6 in the breakfast, the page of the day says "Im Kühlschrank zu wenig, es fehlt: 4 Stück" and the shopping list has "4 Stück Eier". With 2 in the breakfast, the page says "Im Kühlschrank" and the list has no eggs. A dish whose name changed right before the page closed was stored.
- Decided: a cell of the week plan shows the name of the flat as text that wraps, and the choice lies over it without colour, because a choice cuts a long name off.
- Decided: a message about a failed write stays at the lower edge of the window, because the form of a day is longer than a window.
- Decided: a dialog for a new record has the button "Anlegen", because nothing is stored yet.
- The version is 2.1.0. The contract and the client package do not change, so they keep their versions.
- `r-review` runs the gates.

## Review

- security: no secret in the diff, no new listener and no new route, and the query of the page `tag` is checked.
- privacy: no new log line and no new export, and the test data is invented.
- ux-ui: four findings, all fixed: an invalid form closed without a word, a failed presence had no second try, the focus got lost on the page of a day, and some messages did not name the field.
- api-design: not HTTP. The list of exports did not change, and the new menu item has its route.
- observability: two findings, both fixed: a write that failed after its form was gone showed nothing, and the message after a failed delete named the wrong cause.
- performance: no finding. One change on the page of a day sends seven requests to the server on the same machine.
- Finding, fixed: what a person typed during a slow write got lost in the diary. The form now merges the answer of its own write, and not a later reload.
- Finding, fixed: a failed or invalid form vanished on a change of the day, the flat, the tab, or the record. It now stays until the person corrects or discards it.
- Finding, fixed: "Ohne Speichern schließen" stored the change after all, and a retry could store a new meal twice or over the next one.
- Finding, fixed: the page of a day went to another flat when its last person left.
- Second review: `r-reviewer` read the fixes and found eight more points. All are fixed: among them, a write that hangs now fails after 20 seconds, and an empty date no longer removes the fields of a day.
- gates: `make gates` passed with `TOOLS=host`. Skipped tests: 0. `integration` has no test in this repository.
- rule names, method rule, and pattern: `useAutosave` alone decides when a form writes, and the server did not change.
- plan: proven: the menu item and the page `tag` without a query open today at the best flat, `DayPage.test.tsx`.
- plan: proven: checkboxes store who is there and name the other flat, `DayPage.test.tsx`.
- plan: proven: the week plan stores a choice at once, in order, and keeps the trip, `WeekPage.test.tsx`.
- plan: proven: the mark of the fridge agrees with the shopping list, `DayPage.test.tsx` and `mealDraft.test.ts`.
- plan: proven: the shopping list loads again when the person comes back, `ShoppingPage.test.tsx`.
- plan: proven: each form saves itself and keeps what is not stored, `useAutosave.test.tsx` and `DiaryPage.test.tsx`.
- plan: proven: a suggestion of the AI is stored only after a click, `AdaptRecipe.test.tsx` and `OwnWords.test.tsx`.
- plan: proven: a recipe that another page planned meanwhile stays, `DayPage.test.tsx` and `mealDraft.test.ts`.
- plan: proven: the diary sends only the changed fields of one record, `DiaryPage.test.tsx`.
- plan: proven: the last change goes out when the page goes, `useAutosave.test.tsx` and `request.test.ts`.
- regression: the tests "say what is missing when the shopping list still names it" and "loads again when the person comes back to the page" cover the reported fault, and they failed on the old code.
- Left alone: the shopping list still does not say which meal a row belongs to. The client package keeps its version.
