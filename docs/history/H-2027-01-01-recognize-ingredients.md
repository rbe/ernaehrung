---
id: H-2027-01-01-recognize-ingredients
title: The planner recognises German ingredient names
adrs: [ADR-2026-12-25-qth, ADR-2026-12-28-qgc, ADR-2026-12-29-fvt]
skills: [r-plan, r-develop, r-review, r-record, r-node, r-shell, r-security, r-privacy, r-ux-ui-design, r-api-design, r-observability, r-performance]
roadmap: [W-2026-12-25-t4n]
proposals: []
---

# The planner recognises German ingredient names

## Plan

The planner knows German ingredient names from a word list that ships with the program, so that `Lachsfilet` is fish, `Flammkuchen` is not lamb, the food groups of a profile count, and `Ei` at home covers `Eier` in a meal. For a name that the list does not know, the person chooses the food groups on the page `Ernährungsprofile`, and an AI can suggest them on a click. Out of scope: English ingredient names, and the amounts of the shopping list.

- rule change: [ADR-2026-12-25-qth](../adr/ADR-2026-12-25-qth.md): "C", 2027-01-01. The owner answered the question whether the word list is enough with the third option, "Word list, and AI for unknown words".
- rule change: [ADR-2026-12-28-qgc](../adr/ADR-2026-12-28-qgc.md): "C", 2027-01-01. The same answer. The new question sends names, and the server takes only names of its own list.
- rule change: [ADR-2026-12-29-fvt](../adr/ADR-2026-12-29-fvt.md): "C", 2027-01-01. The same answer. No tool changes own words, as no tool changes profiles.
- size: large, because the change has more than 20 files, a new file on disk, and new routes. The plan first said normal and had no AI.
- plan review: `r-reviewer` read the plan together with the first diff, because the size became large late. It found that the rule on longer words was too wide, and the plan now names the exceptions. A second `r-reviewer` read the part about own words before its code, with 8 findings. All are in the plan now.
- boundary: `shared/foods.mjs` holds the words, and `shared/ingredients.mjs` answers what a name means. Both are pure and read no file. `server/planer/views.mjs` and the pages call `shared/ingredients.mjs`, so that the mark on the day page and the answer of the server never differ.

Own words, the part of option C:

- An own word is a name with one or more food groups that the person gave it. `words.json` in the folder of the planner holds them, at most 1000.
- `GET /api/planer/words` gives the own words and the unknown names of the recipes. `PUT` and `DELETE` of `/api/planer/words/{name}` change one own word.
- `POST /api/planer/word-questions` asks the AI for the groups of at most 40 names that the page shows. It is a job, as the other two questions, and it stores nothing. The page stores a suggestion only after a second click.
- Without an AI the page has no button for it, and the person chooses the groups by hand.
- The groups of an own word add to what the word list says. Names that are the same food by `sameIngredient` are one own word.
- An excluded group or wider kind finds an own word of that group: `Milchprodukte`, `Laktose`, `Fleisch`. An excluded `Milch` or `Gluten` does not, because a group does not say it. The card says so.
- A name is unknown when it holds no word of the list. `vegane Butter` is known, so that nobody gives it the group dairy.
- `GET /api/planer/day` also gives the own words, in an optional field, so that the day page marks as the server does.
- A damaged `words.json` stops a write of a recipe before the recipe is stored.
- The reply of the AI counts only for names that were asked and for groups of the contract.
- The person can also add a name that no recipe holds.

The cause of the defect, read in `compatibilityOf` of `server/planer/views.mjs` and run with the tests: the check compares text parts and knows no food, and no code reads `allowedCategories` for a recipe.

The two limits of the page `Kühlschrank`:

- The name at home must equal the name in the meal. This belongs to the slice, because it is the same question: which food does a name mean?
- The amount at home does not count. This is not part of the slice. It needs arithmetic over units, days, and flats, and a name that is recognised is its condition. [W-2027-01-01-csf](../roadmap/W-2027-01-01-csf.md) holds it.

Edge cases:

- An unknown name never conflicts through a food group. It still conflicts when it holds the excluded word.
- `alkoholfreies Bier`, `laktosefreie Milch`, and `Müsli ohne Zucker` do not hold what they say they lack.
- A profile with an empty `allowedCategories` has no limit, as in `mergeProfiles`. The dialog refuses a profile that excludes every group.
- A longer word holds the food at its end, such as `Wildlachs`. The list names each exception, such as `Kokosmilch`.
- For the fridge, a doubtful pair counts as two foods, because a wrong match would take a needed ingredient off the shopping list.
- Rule 4 of [ADR-2026-12-25-qth](../adr/ADR-2026-12-25-qth.md) stays: for a write, two names are the same only when they differ in case or outer spaces.

Check lines:

- security: no listener, no secret, no command. The names have the bounds of the contract (200 characters, 200 ingredients).
- privacy: `words.json` holds ingredient names and no person, with mode `0600`. Nothing is logged. The question about words holds ingredient names only, goes out only on a click, and the page names the receiver. The prompts for recipes also name the excluded food groups, and no person.
- ux-ui-design: unknown names and own words stand in one card under the profiles, each with its named buttons. The dialog for the groups has the same checkboxes as the profile. The person ticks in the profile dialog which food groups the profile excludes. Native checkboxes in a labelled group, German and English texts, an error text when every group is ticked.
- api-design: three new paths, and one optional field in the answer of the day, so each client of today keeps working. Codes as the fridge and the recipe questions have them. `shared/ingredients.mjs` exports `ALL_CATEGORIES`, `allowedGroups`, `excludes`, `foodGroupsOf`, `ownWordsOf`, and `sameIngredient`. The words stay internal.
- observability: no start line, no log line. The profile dialog says that the list does not know each food.
- performance: at most 200 ingredients with 200 excluded words for each profile and recipe. The answer for each name and each word is kept in memory with a bound of 20000.

## Develop

The word list is in `shared/foods.mjs`, and `shared/ingredients.mjs` reads it. `compatibilityOf` and `shoppingList` of `server/planer/views.mjs` and the marks of the day page call it. The profile page shows the excluded food groups, and the profile dialog changes them. The two prompts for the AI name the excluded food groups. The version is 1.9.0.

`server/planer/words.mjs` keeps the own words, and `src/planer/OwnWords.tsx` is their card on the page `Ernährungsprofile`. `FoodGroupChoice.tsx` holds the checkboxes for the profile dialog and the dialog of an own word.

The word list was compared with the 1367 German names of the Swiss food composition table, which the owner keeps in `rbe/leben`. Names without a known word fell from 203 to 74. The comparison found wrong groups, such as honey in `Honigmelone`, snails in `Zimtschnecke`, and a roast in `angebratene Zwiebeln`. The plurals were compared with the German data of UniMorph, as the report of `rbe/emailtodisk` recommends. It found `Steaks`, `Champignons`, `Kürbisse`, and `Kürbiskerne`. No data of the two sources is in the repository.

- r-node: the language skill for the JavaScript and TypeScript files. No dependency was added.
- r-shell: the `Makefile` copies the new files into `build/dist`.
- Decided: a partly filled `allowedCategories` now counts, so the starter profiles `Vegetarisch` and `Vegan` also refuse `Garnelen`, because both lists lack seafood. If wrong: a recipe shows a conflict that the person does not want, and one click on the group removes it.
- Decided: `Gluten` covers oats, and `Nüsse` covers peanuts, because a person who excludes them is mostly better served with a conflict too many. If wrong: a conflict too many.
- Decided: `Fleisch` covers poultry and gelatine. Sausage, minced meat, and gelatine count as pork while the name holds no other animal. If wrong: a conflict too many.
- Decided: bread and biscuits of another cereal, such as `Roggenbrot`, count as wheat, because bought ones often hold it. `Dinkelmehl` does not. If wrong: a conflict too many.
- Decided: `Kokosjoghurt` counts as dairy, because it can be milk yoghurt with coconut. `Mandeljoghurt` does not. If wrong: a conflict too many.
- Decided: `Nudeln ohne Ei und Milch` still conflicts with `Milch`, because `ohne` covers one word. If wrong: a conflict too many.
- Decided: for vegetables, herbs, and cheese, the preparation behind a comma does not count for the fridge. `gehackte Tomaten` and `Rindfleisch, gehackt` stay foods of their own. If wrong: an ingredient stands on the shopping list that is at home.
- Failed: one rule that each longer known word hides the excluded word, because `Kokos` then did not find `Kokosmilch`, and `Lachs` did not find `Wildlachs`. A list names the exceptions now.

`r-review` runs the gates.

## Review

Six check agents and `r-reviewer` read the change. A second `r-reviewer` read the fixes and ran about 450 names. A third one read the own words.

- security: no secret in the diff, input checked. Finding, fixed: the lookup of irregular plurals was a plain object and answered for `constructor`. It is a `Map` now.
- privacy: no finding. The prompt also names the excluded food groups, and no person.
- ux-ui-design: no finding. The checkboxes pass criterion 2.5.8 by the spacing exception. The profile page and the dialog were opened in a browser at 1000 and 390 pixels.
- api-design: not HTTP. The exports match `shared/ingredients.d.mts`.
- observability: no finding.
- performance: 3 findings, fixed. The words of a token are remembered, the bound is 20000, and a profile is asked once. 500 recipes with 7500 different names and 5 profiles took 164 ms on the first request and 39 ms on the second.
- Findings of the first `r-reviewer`, fixed: short words (`Reis` in `Basmatireis`), `H-Milch`, `Pfeffersteak`, `Wildlachs`, `Butter oder vegane Margarine`, the group of a wider kind, wheat in flour, pork in sausage, beer, missing words, and wrong pairs for the fridge.
- A third `r-reviewer` read the own words and the longer word list, ran about 550 names, and ran the six checks. Security, privacy, and api-design: no finding. 10 findings, fixed: ice cream such as `Himbeereis`, a fried food equal to the raw one, `Butterkeks`, names that say what they lack, `Gemüseplätzli`, `Branntweinessig`, pastry snails, the focus after the dialog, an AI that knows no name, and the search for equal names. The card was opened in a browser at 1000 and 390 pixels with a stand-in AI.
- A fourth `r-reviewer` read these fixes, with 5 findings, fixed: `Kirschen` in `Kirschkuchen`, real snails, `Holunderbeereis`, `Füllung (Sellerie, Speck)`, and `Schnecken` in `Zimtschnecken`. Tests cover each one.
- Findings of the second `r-reviewer`, fixed: a vegan alternative in brackets, `Burgerbrötchen`, `Hackfleisch vom Rind`, `eifreie Mayonnaise`, `Hagebuttentee`, `Mandeljoghurt`, and `Sesamöl`. Left as decided above: rye bread and `ohne` before two words.
- Method, names, and pattern: server and pages call `shared/ingredients.mjs`, as the boundary says.
- plan: proven: `Lachsfilet` is fish and `Flammkuchen` is not lamb, `server/planer/views.test.mjs` and `shared/ingredients.test.mjs`.
- plan: proven: the food groups of a profile count, `server/planer/views.test.mjs`.
- plan: proven: `Ei` at home covers `Eier` in a meal, `server/planer/views.test.mjs`.
- plan: proven: the day page marks as the server does, `src/planer/mealDraft.test.ts`.
- plan: proven: the dialog shows and changes the food groups and refuses a profile without one, `src/planer/ProfilesPage.test.tsx`.
- plan: proven: an unknown name conflicts only when it holds the excluded word, `shared/ingredients.test.mjs`.
- plan: proven: names that say what they lack, `shared/ingredients.test.mjs`.
- plan: proven: a doubtful pair counts as two foods, `shared/ingredients.test.mjs`.
- plan: proven: the prompts name the excluded groups and no person, `server/planer/recipe-ai.test.mjs`.
- plan: proven: the new files ship, `scripts/pack-list.test.mjs`.
- plan: proven: own words count for recipes and the day, one word for each food, at most 1000, and a damaged file stops a write first, `server/planer/words.test.mjs`.
- plan: proven: the question runs as a job, sends only names of the own list, and stores nothing, `server/planer/words.test.mjs`.
- plan: proven: the reply counts only for asked names and known groups, `server/planer/recipe-ai.test.mjs`.
- plan: proven: which excluded kinds find an own word, and what an unknown name is, `shared/ingredients.test.mjs`.
- plan: proven: a suggestion is stored after a second click, the groups can be chosen without an AI, and a typed name can be added, `src/planer/OwnWords.test.tsx`.
- plan: proven: the day page marks an own word, `src/planer/mealDraft.test.ts`.
- regression: `finds the food in the name, and counts the food groups of a profile` failed on the old code.
- Left alone: the amounts of the shopping list, which are [W-2027-01-01-csf](../roadmap/W-2027-01-01-csf.md). The 74 names of the Swiss table that stay unknown, which are mostly Swiss dishes and pastries. `Berliner`, because `Berliner Weiße` is no pastry.
