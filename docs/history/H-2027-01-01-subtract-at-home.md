---
id: H-2027-01-01-subtract-at-home
title: The shopping list subtracts what is at home
adrs: [ADR-2026-12-25-qth]
skills: [r-plan, r-record, r-develop, r-node, r-review, r-release]
roadmap: [W-2027-01-01-csf]
proposals: []
---

# The shopping list subtracts what is at home

## Plan

The shopping list subtracts the amounts of the fridges from what the planned meals need, and names only the rest. Out of scope: no change of the fridge by the list, no effect of the best-before date, no new field in the contract.

Question: How should the shopping list count what is already at home? Answer of the owner, 2027-01-01: "Subtract it".

- size: normal, because it adds two server files, changes a rule in force, and touches no stored data and no route.
- boundary: `server/planer/shopping.mjs` computes the list on each request and stores nothing; only `server/planer/amounts.mjs` reads an amount; the pages show the answer.
- rule change: [ADR-2026-12-25-qth](../adr/ADR-2026-12-25-qth.md): "Subtract it", 2027-01-01.
- security: no listener, no secret, no new input. The pattern for an amount runs in linear time on at most 50 characters.
- privacy: no new personal data.
- ux: one ingredient can have a row to carry and a row to buy. The texts of both pages say how the list counts.
- api: the schema of the list stays as it is.
- observability: no new message.
- performance: the list reads the stored months from today to the week, at most one file for each month.

## Develop

`shopping.mjs` holds the functions that were in `views.mjs`, and shares out the amounts. `amounts.mjs` reads and writes amounts. r-node: the language skill for the files. `README.md` and the texts of the two pages describe the new rule. The version is 1.10.0.

- Decided: an entry without an amount, or with a unit that does not fit, counts as enough, because the list did that before. If wrong: an ingredient is missing from the list.
- Decided: the meals from today on take the amounts first, also for a later week, because the fridge shows what is there now. If wrong: a later week lists too much.
- Decided: a flat gives away only what its own meals leave, because its persons need it. If wrong: the owner buys what could be carried.

`r-review` runs the gates.

## Review

Not invoked yet.
