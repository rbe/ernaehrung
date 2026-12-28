---
id: H-2026-12-28-planner-asks-ai-service
title: The planner asks the AI service itself
adrs: [ADR-2026-12-28-qgc, ADR-2026-12-25-qth]
skills: [r-plan, r-develop, r-review, r-record, r-node]
roadmap: [W-2026-12-25-cd2]
proposals: []
---

# The planner asks the AI service itself

## Plan

This is slice 3 of the plan P-2026-12-26-6tg of rbe/finanzdesk. The owner said "continue" on 2026-12-28. The choices of the owner from 2026-12-25 and 2026-12-26 hold: the AI settings live only in the AI service, an app without OrgMe starts the image of the service with it, and cloud AI has one switch for each app that is off at the start.

- The server of this program asks the service, and the page asks the server. Declined: the page asks the service, because the token of the service must not reach the browser.
- Each question is a job. OrgMe waits at most 30 seconds for the start of an answer, and a local model can need longer.
- Declined: a route that passes on a free prompt, because it opens the AI of the owner for any question.
- Boundary: no change in rbe/orgme-ai. rbe/orgme-contract and rbe/finanzdesk lose `askAi` in pull requests of their own.

## Develop

node: the language skill for the JavaScript and TypeScript files. shell: the skill for the Make recipe.

- Server: `ai-service.mjs` asks the service, `jobs.mjs` holds the running questions, and `recipe-ai.mjs` moved from the page to the server. New routes: `GET /api/planer/ai`, `POST /api/planer/recipe-suggestions`, `POST /api/planer/recipe-adaptations`, and `GET` and `DELETE /jobs/{id}`.
- Pages: the day page always links to the suggestions. The suggestion page says why there is no AI. Each AI button names who receives the question.
- `make run` starts the AI service in the pod of this program. The image and the UI package are version `1.4.0`.

Tried on Linux with the real images of this program and of the AI service, and with a stand-in for Ollama:

- An answer after 35 seconds arrives on the page.
- "Abbrechen" and leaving the page close the request at the model.
- The states "no AI set up", "cloud switch off", "service stopped", and "image missing" show their own text. A change of the settings holds at once.

Not tried: a Mac, a real model, and a cloud provider.

## Review

- security: the token goes only over HTTPS to the pinned certificate, and no route takes a free prompt. Fixed: the answer of the service had no size limit. It is 4 MB now.
- privacy: a prompt holds no person, and no log line holds a prompt or a reply.
- ux-ui-design: running, stopped, failed, and each state without an AI have a text. The page was looked at in Chromium at 390 and 1000 pixels.
- api-design: `make contract-check` passes with contract version 4. New status codes are `202`, `409`, and `429`.
- observability: the start line says whether there is an AI. Fixed: an unusable reply wrote no log line.
- performance: an answer of the model takes far longer than this program. No list is read more often than before.

Findings of the review, all fixed here:

- A question that no page watched could run forever, and four of them blocked the AI. The server stops it after 5 minutes.
- An open page could still name a local AI after the owner changed the settings to a cloud AI. The page now sends the host that it shows, and the server answers `409` when the host changed.
- An ended job was forgotten only when the next one started. The server now forgets it by itself.
- No test proved that the token and the certificate are read at each request.

The gates `make editorconfig`, `make format`, `make lint`, `make test`, `make integration`, and `make coverage` passed.

Left alone: the launcher of `make install` starts no AI service.
