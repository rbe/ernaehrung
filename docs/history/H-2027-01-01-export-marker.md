---
id: H-2027-01-01-export-marker
title: The JSON export of the diary has no old name
adrs: [ADR-0010]
skills: [r-plan, r-develop, r-node, r-review, r-release, r-record]
roadmap: []
proposals: []
---

# The JSON export of the diary has no old name

## Plan

The owner asked on 2027-01-01 to take the old name `ernaehrung` out of the JSON files. The marker in the JSON export is `tagebuch` instead of `ernaehrung-tagebuch`. Out of scope: the texts that explain the change of the name.

- size: normal, because the change has 4 files and a rule in force changes. The first version of this text said small, and that was wrong.
- boundary: `src/transfer.ts` owns the export format and its import. No other code reads the marker.
- rule change: [ADR-0010](../adr/ADR-0010.md): "Fix for board files and JSON files. Clean up old repository names.", 2027-01-01.

## Develop

`r-node` was used. `src/transfer.ts` writes the new marker. The import never read the marker, so files with the former marker still import, and a test proves this. The version is 2.0.1.

## Review

All six gates passed on this machine with `TOOLS=host` after the last edit, and no test was skipped.

- security: no input, secret, or listener changes.
- privacy: no personal data is added.
- ux-ui-design: no screen changes.
- api-design: no route and no body changes.
- observability: no message changes.
- performance: no data path changes.
- r-reviewer: no findings. It read that the import never looks at the marker.
- regression: none, no code was wrong.
- plan: proven: the export has the new marker and an old file imports, `src/transfer.test.ts`.
