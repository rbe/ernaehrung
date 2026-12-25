---
id: H-2026-12-25-demo-data
title: make demo-data writes an invented diary
status: open
adrs: [ADR-0010]
skills: [r-plan, r-record, r-develop, r-node, r-review]
roadmap: []
proposals: []
---

# make demo-data writes an invented diary

## Plan

On 2026-12-25 the owner asked for test data for ernaehrung, dashboard, erechnung, and odisee26, after the test data of OrgMe worked.

## Develop

node: the language skill. `scripts/demo/` writes 42 days with two patterns, and a CSV file with one row that is not valid. The test reads both with the code of the app.

## Review

OrgMe showed the diary in its page. security, privacy: invented data, and a folder without the marker stays unchanged. performance: under one second. ux-ui-design, api-design: no screen and no route. observability: one line for each run. Not run: the pod on the Mac.
