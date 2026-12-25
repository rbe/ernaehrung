---
id: H-2026-12-25-planner-look
title: The planner pages keep the look of the design package inside OrgMe
status: closed
adrs: [ADR-0010]
skills: [r-develop, r-node, r-review]
roadmap: []
proposals: []
---

# The planner pages keep the look of the design package inside OrgMe

## Plan

No r-plan: the look at the pages inside OrgMe found a defect. OrgMe loads only the variables of `@rbe/orgme-ui`, so the pages had no margins, and their buttons and cards had no style.

- Declined: OrgMe loads the whole style sheet of the package, because its styles of plain elements change the core pages of OrgMe.
- Declined: a new export of the component styles in `rbe/orgme-ui`, because it needs one more release and still leaves out the plain elements.

## Develop

Language skill: `r-node`. `src/planer/design.css` holds the rules of the package that the planner uses, only inside `.ernaehrung-planer`. `scripts/planner-look.test.mjs` compares them with the package. [ADR-0010](../adr/ADR-0010.md) rule 6 says so.

## Review

All six gates passed. All pages were opened inside a production build of OrgMe with the demo data at 1280 px and 390 px: no console error, no sideways scroll. A question to a stand-in for the AI gave two recipes, and a stop closed the request to it. Security, privacy, API, observability, and performance: no finding, only styles changed. Not tested: the container image and the Mac.
