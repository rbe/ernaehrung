---
id: H-2026-12-31-look-and-language
title: The diary and the planner have German and English, follow the language of OrgMe, and take its look
status: open
adrs: [ADR-0010, ADR-2026-12-25-qth]
skills: [r-plan, r-develop, r-review, r-record, r-node, r-ux-ui-design]
roadmap: []
proposals: []
---

# The diary and the planner have German and English, follow the language of OrgMe, and take its look

## Plan

size: normal. The owner said on 2026-12-31: "Yes, all should look the same and integrate seamless with OrgMe!". The pages were German only, and the planner kept its own copy of the styles of the package. Out of scope: a translation of the stored values, of the messages of the server, and of the user docs.

boundary: OrgMe owns the language, the margins, the plain elements, and the `ui-` classes. The page owns its texts and only the styles that the package has no class for. Pattern: rule 9 of rbe/orgme-contract v0.16.0.

- security: no listener, no secret, no new input. Each text is a React text node.
- privacy: the browser keeps only the chosen language.
- ux-ui-design: the dialogs, the empty, and the error states are in both languages.
- api-design: `navGroups` and the prop `language` are new and optional, contract rule 9 of v0.16.0. No route changes.
- observability: no new message of the server.
- performance: the texts are in the bundle, no new request. A change of the language loads nothing again.

## Develop

`r-node`. Each part of a page has a file `*.texts.ts` with both languages. The German words of `shared/diary.mjs` stay in the file, in the CSV, and in each request, and `src/diaryWords.ts` holds the English word that the page shows. A failed call is kept as a value, so its text changes with the language. `src/planer/design.css` and its test are deleted, because OrgMe now gives the page these rules; a test in rbe/finanzdesk compares them with the package.
Decided: a message of the server stays German. If wrong: give each message a code.
Decided: without the prop `language`, a page in a shell is German, as before. If wrong: change the start value in `src/language.ts`.

## Review

plan: met. regression: the tests of each page run in German as before. New tests prove English texts with the same request bodies, typed text that stays after a change of the language, and an English word for each value of `shared/diary.mjs`.
Looked at in Chromium inside OrgMe: German in light, English in dark, and English at 390 px. No page scrolls sideways. Not looked at on a Mac.
