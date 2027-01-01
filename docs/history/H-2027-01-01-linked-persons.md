---
id: H-2027-01-01-linked-persons
title: A person of the food planner links to a person of OrgMe
adrs: [ADR-2026-12-25-qth, ADR-0010, ADR-0002]
skills: [r-plan, r-develop, r-review, r-node, r-security, r-privacy, r-ux-ui-design, r-api-design, r-observability, r-performance]
roadmap: []
proposals: []
---

# A person of the food planner links to a person of OrgMe

## Plan

The owner links a person of the food planner to a person of OrgMe on the page of the persons, and OrgMe asks `GET /persons` for the linked persons. Out of scope: a link made by the assistant, a button that creates a person in OrgMe, and the page of OrgMe that shows the linked persons.

- Question: should persons link to OrgMe? Answer of the owner, 2027-01-01: yes, in all apps, and each app still runs alone.
- Question: link equal names automatically, suggest them, or only by hand? Answer of the owner, 2027-01-01: suggest, and the owner confirms.
- rule change: [ADR-2026-12-25-qth](../adr/ADR-2026-12-25-qth.md), [ADR-0010](../adr/ADR-0010.md), [ADR-0002](../adr/ADR-0002.md): "Persons in all apps (you asked for erechnung and emailtodisk) should link to OrgMe", 2027-01-01.
- size: large, because the change has 22 files. The plan said normal at first: it adds one optional field to `persons.json` and one read route.
- plan review: an independent reviewer compared the finished change with each point of this plan, because the change became large only then. It found one point without a test, the removal in the dialog, and the test is there now.
- boundary: `server/planer/records.mjs` owns the field `orgmePerson`, the schemas check it, and a page gets the persons of OrgMe only through the prop `persons` of the shell. The pattern is the existing change of one record with `PUT`.
- security: the id is an input with 1 to 200 characters, and `GET /persons` needs the token of OrgMe.
- privacy: the planner stores only the id. `GET /persons` answers the names of the linked persons to OrgMe on the same machine.
- ux-ui-design: the card of a person shows the link or the suggestion, and the dialog holds the choice. A failed load and a deleted person have their own text.
- api-design: the field is optional, null removes it, 400 for a wrong id, 404 for an unknown person.
- observability: no new output.
- performance: `GET /persons` reads `persons.json` once, with at most 50 persons.

## Develop

A person has the optional field `orgmePerson`, `server/planer/linked-persons.mjs` answers `GET /persons`, and the page of the persons has the suggestion, the link, and the choice in the dialog. `r-node` was used. The version is 1.8.0, and the contract is v0.18.0. `r-review` runs the gates.

- Decided: a name that the owner picks in the guided setup also brings the link, because rule 19 of the contract says so. If wrong: one click removes it.
- Decided: when two persons of OrgMe have the same name, the setup takes the name without a link, because the program cannot know which one the owner means. If wrong: the owner makes the link on the page of the persons.
- Decided: the assistant tool `list_persons` answers the field `orgmePerson` too, because it is an id without a meaning outside OrgMe. If wrong: the AI provider that the owner chose learns that a person has a link.

## Review

- gates: all six ran with `TOOLS=host` and passed. Skipped tests: 0. The image build needs Podman and did not run here. CI runs it.
- security: no secret, the same listener, the id is a text of 1 to 200 characters, and `GET /persons` needs the token.
- privacy: the planner stores only the id, and `GET /persons` answers the names of the linked persons to OrgMe on the same machine.
- ux-ui-design: each state has a text in both languages, two persons of OrgMe with one name have a number, and the button keeps the focus.
- api-design: the handler, the contract file, and the types changed together.
- observability: no new log line.
- performance: one read of `persons.json` with at most 50 persons.
- method rule, name rule, pattern: each function does one thing, and the link uses the existing `PUT` of one person.
- Findings, all fixed: a weaker input in a test of the proposals; `GET /persons` was missing in [ADR-0002](../adr/ADR-0002.md) and in the glossary; the setup linked one of two persons with the same name when the other was linked; two persons with the same name looked the same; the length of an id was counted in another unit than in the schema; the focus was lost after a click; the README described a page of OrgMe that this change does not build.
- plan: proven: the page suggests an equal name and links only after a click, `PersonsPage.test.tsx`.
- plan: proven: the dialog links any person of OrgMe and removes the link, `PersonsPage.test.tsx`.
- plan: proven: a failed load, a deleted person, and a page without OrgMe, `PersonsPage.test.tsx`.
- plan: proven: a name from the guided setup brings its link, `SetupPage.test.tsx`.
- plan: proven: the field is optional, null removes it, 400 for a wrong id, 404 for an unknown person, `linked-persons.test.mjs`.
- plan: proven: `GET /persons` answers the linked persons and needs the token, `linked-persons.test.mjs` and `subsystem.test.mjs`.
- Left alone: nothing.
- regression: none, this change fixes no fault.
