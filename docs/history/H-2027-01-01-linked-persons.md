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
- size: normal, because the change adds one optional field to `persons.json` and one read route, and the contract already fixes their form.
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

Not invoked yet.
