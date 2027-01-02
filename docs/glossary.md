# Glossary

Each row is one term that the user and the agents use for one thing. `r-record` writes each row. The communication contract says when an agent reads this file.

| Term | Meaning | Path |
| --- | --- | --- |
| ADR | An architecture decision record: one file that states a rule for every change, with the reason. | `docs/adr/` |
| AI service | The program `rbe/orgme-ai`, which holds the AI settings of the owner and asks the model for each app (German `KI-Dienst`). | `server/planer/ai-service.mjs` |
| analysis | The comparison of rated meals with and without a feature, German `Auswertung`, which marks a feature only at `MIN_N` meals and a difference of `MIN_DIFF`. | `src/Analysis.tsx` |
| assistant tool | One function of the diary or the planner that the assistant of OrgMe can call. | `server/assistant-tools.mjs` |
| board | The files that record open work and rules: the roadmap, the ADRs, the history files, and the glossary. | `docs/` |
| CI | Continuous integration: the GitHub Actions workflow that calls the Make targets. | `.github/workflows/ci.yml` |
| client | The TypeScript package `@rbe/foodie-client`, which `publish-client.yml` publishes on a tag `client-v*`. | `client/bundle.mjs` |
| client folder | The folder that `ORGME_AI_CLIENT_DIR` names, with the token and the certificate that the AI service writes for this program. | `server/planer/ai-service.mjs` |
| contract | The file `shared/openapi.json`, which describes `/api/tagebuch` and the routes under it, the routes under `/api/planer/`, `/tools`, `/persons`, `/person-links`, and `/jobs/{id}`. | `shared/openapi.json` |
| day review | The once-a-day entry (German `Tag`) for stool, sleep, stress, exercise, and medication. | `src/DayForm.tsx` |
| diary | The whole record of meal entries and day reviews, which the program stores in one JSON file (German `Tagebuch`). | `shared/diary.mjs` |
| diary file | The file `data/tagebuch.json` that holds the diary; `--file` or `FOODIE_FILE` changes the path. | `server/tagebuch-api.mjs` |
| feature | A property of a meal, such as onion, rye bread, or eating fast, which the analysis compares (German `Merkmal`). | `shared/diary.mjs` |
| flat | A place where persons eat, at home or on a trip (German `Wohnung`). | `server/planer/records.mjs` |
| food group | One of the 17 categories of the contract, such as fish or dairy, that a food profile allows or excludes (German `Lebensmittelgruppe`). | `shared/foods.mjs` |
| food profile | What a person does not eat and prefers (German `Ernährungsprofil`). | `server/planer/starter-profiles.mjs` |
| foodie | This project, its command, and its name in the OrgMe contract: the food diary with the food planner beside it. | `server/subsystem.mjs` |
| gate | One of the six checks `make editorconfig`, `make format`, `make lint`, `make test`, `make integration`, and `make coverage`. | `Makefile` |
| history file | The record of one closed task: what each stage did and what each gate returned. | `docs/history/` |
| image | The container image `ghcr.io/rbe/foodie`, which is the delivery of this project. | `Containerfile` |
| import and export | The CSV and JSON transfer of the diary in the app under the German heading `Daten`. | `src/transfer.ts` |
| job | One question to the AI that runs on the server while the page asks for its state. | `server/planer/jobs.mjs` |
| login service | The program `rbe/orgme-login`, which signs the owner in for foodie when foodie runs on its own. | `server/login-gate.mjs` |
| marker | One feature that the user ticks on a meal, listed in groups such as onion plants and bread and pastries. | `shared/diary.mjs` |
| meal entry | One meal with its time, food, drinks, markers, and symptom ratings, German `Eintrag`. | `src/MealForm.tsx` |
| MIN_DIFF | The smallest difference between the symptom scores with and without a feature, 0.75, at which the analysis marks the feature. | `shared/diary.mjs` |
| MIN_N | The smallest number of rated meals with a feature, 3, at which the analysis marks the feature. | `shared/diary.mjs` |
| OrgMe | The organizer application that mounts the diary as a subsystem under the common contract of rbe/orgme-contract. | `docs/adr/ADR-0010.md` |
| own word | An ingredient name with the food groups that the owner gave it, because the word list does not know it (German `eigene Zutat`). | `server/planer/words.mjs` |
| pipeline rules | The document that lists where the pipeline of this repository differs from the pipeline contract. | `docs/pipeline-rules.md` |
| planner | The food planner: persons, flats, presence, food profiles, recipes, meal plans, and the shopping list (German `Essensplaner`). | `server/planer/planner-api.mjs` |
| planner folder | The folder `planer/` beside the diary file, which holds the files of the planner. | `server/planer/files.mjs` |
| Podman | The only container engine of this project; every Make target runs its tools in a Podman container. | `Containerfile` |
| presence | The record that a person is at a flat on a day (German `Anwesenheit`). | `server/planer/months.mjs` |
| roadmap row | One file of `docs/roadmap/`: a feature, a defect, or a question that is not done. | `docs/roadmap/` |
| score | The strongest symptom rating of a meal, one for the stomach (fullness, heartburn) and one for the bowel (bloating, wind, pain). | `shared/diary.mjs` |
| self-signed certificate | The TLS pair `data/tls/cert.pem` and `data/tls/key.pem`, which the server creates on first use and replaces when expired. | `server/tls-cert.mjs` |
| smoke check | The image check that needs `eintraege` on `/api/tagebuch` and `id="root"` on `/`. | `docs/pipeline-rules.md` |
| subsystem folder | The folder that `ORGME_SUBSYSTEM_DIR` names; the diary file is `tagebuch.json` in it and the server then speaks plain HTTP. | `server/subsystem.mjs` |
| symptom | A complaint that the user rates for a meal, German `Beschwerde`; the five symptoms are fullness, heartburn, bloating, wind, and pain. | `shared/diary.mjs` |
| token file | The file that `ORGME_TOKEN_FILE` names; it holds the bearer token that every request needs, or a sign-in at the login service instead, with mode `0600`. | `server/subsystem.mjs` |
| UI package | The export `foodie/ui` with `navGroup`, `navGroups`, `routes`, and `foodieUi`, which OrgMe mounts. | `src/ui/index.ts` |
| Verträglichkeitstagebuch | The German name of the diary page: a local food and symptom diary that compares meals with and without a feature. | `artifact/vertraeglichkeitstagebuch.html` |
