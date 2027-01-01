---
id: H-2027-01-01-fridge-page
title: A page of the food planner for what is in each fridge
adrs: [ADR-2026-12-25-qth]
skills: [r-plan, r-record, r-develop, r-node, r-review, r-release, r-security, r-privacy, r-ux-ui-design, r-api-design, r-observability, r-performance]
roadmap: [W-2026-12-25-p45]
proposals: []
---

# A page of the food planner for what is in each fridge

## Plan

The owner enters, changes, and removes on one page what is in the fridge of each flat, and the shopping list leaves these ingredients out or names the other flat to bring them from. Out of scope: a comparison of amounts, a better match of ingredient names, and a button that moves bought items into the fridge.

- size: large, because the change has more than 20 files. It adds two routes in the pattern of the presence routes and one page, and it changes no stored format.
- boundary: the server owns the fridge in `flats.json`, and the page changes one ingredient with each call, as rule 4 of [ADR-2026-12-25-qth](../adr/ADR-2026-12-25-qth.md) says for every record.
- The owner asked for the page on 2027-01-01: he enters what is at home, and the shopping list uses it.
- Result: a page `kuehlschrank` with one card for each flat, home or travel. A card lists the ingredients with amount and best-before date, and has a form for a new one. The ingredient that expires first stands first.
- Empty cases: without a flat the page links to the flats. A fridge with nothing in it says so. Error case: the text of the server stands beside the form or the list.
- Edge cases: an ingredient stands once in a fridge, compared as the shopping list compares it. The form refuses a name that is already there, with a text at the field. A stored list with the same name twice, which only `PUT /api/planer/flats/{id}` can write, becomes one entry on the next write of that name.
- Two windows: each call changes one ingredient, so two windows do not undo each other.
- security: no listener, no secret. The ingredient in the path has a bound of 200 signs, the body has a schema, and a fridge holds 500 ingredients.
- Two writes of the same ingredient: the last one wins, as for a day of the presence.
- The shopping list names the flat to bring an ingredient from, and links to the fridge page. Before, it said only „Wohnung A“ or „Wohnung B“.
- The assistant gets the tools `set_fridge_item` and `delete_fridge_item`, because `change_flat` replaces the whole fridge and can undo an entry of the page.
- privacy: food in a flat is stored in the file that already holds it. No log line names it.
- ux-ui-design: the person types what is at home and removes what is used up. German and English.
- api-design: `PUT /api/planer/flats/{id}/fridge/{ingredient}` answers 200 with the item, and `DELETE` answers 204. A flat that does not exist answers 404, and so does the `DELETE` of an ingredient that is not there. `PUT` creates it. A misfit answers 400. The contract changes with the handler. The UI package exports `FridgePage`, the route `kuehlschrank`, and the nav item `ernaehrung-kuehlschrank`. A shell may rely on the three, and the card, the form, and the dialog stay inside.
- observability: no new start line. A user error shows on the page, and the log stays as it is.
- performance: at most 500 ingredients in a fridge. Each request reads `flats.json` once.
- plan review: `r-reviewer` read the plan after commit `73c17d1`, when the change had become large. It found that the shopping list did not name the other flat, that the whole-list write of a fridge stayed open to the assistant, and that two writes of one ingredient were not decided. The plan now has a line for each.
- Declined: a page that sends the whole list with `PUT /api/planer/flats/{id}`, because two windows would undo each other.

## Develop

- The server has the two routes in `server/planer/fridge.mjs`, and `shared/openapi.json` describes them (contract file 1.4.0). The package version is 1.7.0.
- The page is `src/planer/FridgePage.tsx` with a card for each flat, a form to add, and a dialog to change. The side bar has the item `Kühlschrank` / `Fridge` after the shopping list, alone and in OrgMe.
- The shopping list links to the new page. `README.md` describes the page.
- r-node: the language skill for the JavaScript and TypeScript files.
- Run in a browser with the invented data of `make demo-data`: two ingredients entered on the page left the shopping list of the week.
- Decided: any amount of an ingredient keeps it off the shopping list, as before, because amounts are free text. If wrong: one egg at home hides the six eggs that a meal needs.
- Decided: an expired ingredient still counts as at home, and the page marks it `Abgelaufen`. If wrong: the list misses an ingredient until the owner removes the old one.
- Decided: the last write of the same ingredient wins. If wrong: a second window that adds the same ingredient at the same time replaces the amount and the date.
- Decided: a stored date that is no calendar day shows as text, and the dialog shows an empty date. If wrong: a save there drops that text.
- Decided: a removal asks no question, because one line enters the ingredient again. If wrong: a wrong click costs one new entry.
- `r-review` runs the gates.

## Review

Not invoked yet.
