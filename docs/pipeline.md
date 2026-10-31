# Pipeline

Ein Workflow, `.github/workflows/ci.yml`. Jeder Job ruft das Makefile-Target mit demselben Namen auf.

`setup` prüft bei einem Tag `v*`, ob er zur Version in `package.json` passt, installiert die Abhängigkeiten mit `npm ci` im Image Node 24 und führt `npm audit` aus. Meldungen von `npm audit` bleiben eine Warnung. Der Job gibt `node_modules` als Artefakt weiter. Bei einem Push laden `build` und `test` dieses Archiv. Ein manueller `build` oder `test` installiert die Abhängigkeiten im eigenen Lauf, wenn `node_modules` fehlt.

```mermaid
flowchart LR
  setup --> build
  setup --> test
  docsJob[docs]
  build --> npmPackage[npm-package]
  test --> npmPackage
  test --> report
  npmPackage --> publishNpm[publish-npm]
  report --> publishNpm
  build --> publishContainer[publish-container]
  report --> publishContainer
  npmPackage --> publishGithub[publish-github]
  report --> publishGithub
```

Die Linien sind die `needs`-Einträge. `build` und `test` laufen nebeneinander, sobald `setup` fertig ist. `build` baut das Image, prüft es mit Podman und prüft das Linux-Binary `build/ernaehrung` im Node-24-Image. `test` schreibt Coverage und Testergebnis nach `build/`. `docs` startet ohne Abhängigkeit und schreibt HTML aus `docs/` nach `build/docs`, neben den anderen Jobs. `npm-package` wartet auf `build` und `test`, lädt das Artefakt `build` und packt die gebaute App. `report` startet nach einem erfolgreichen `test` und läuft neben `build` und `npm-package`. Der Job sammelt Coverage und Testergebnis. Auf einem Push startet `report` nur, wenn `test` solche Dateien geschrieben hat. Ein manueller `report` ohne diese Dateien meldet, dass nichts zu sammeln ist. `publish-npm`, `publish-container` und `publish-github` starten nebeneinander, sobald `report` und der Job mit ihrer Datei fertig sind. `publish-npm` und `publish-github` laden den Tarball aus `npm-package`. `publish-container` lädt das Image-Archiv aus `build`, wenn dieser Job es abgelegt hat.

Ein Branch-Push führt `setup`, `build`, `test`, `npm-package`, `report` und `docs` aus und veröffentlicht nichts. Ein Tag `vX.Y.Z` führt dieselben Jobs aus und startet danach die Publish-Jobs entlang der Linien. `workflow_dispatch` startet den gewählten Job auf dem gewählten Ref. `npm-package`, `publish-npm` und `publish-github` starten dabei auch `build` und `test`. `publish-npm` und `publish-github` starten zusätzlich `npm-package`. Ein manueller `publish-container` lädt das Image-Archiv, wenn `build` in diesem Lauf erfolgreich war. Fehlt das Archiv, baut `make publish-container` das Image. Ein manuell gewählter Publish-Job läuft auch, wenn `report` in diesem Lauf übersprungen wurde. CI startet bei einem Branch-Push, einem Tag `v*.*.*` und bei `workflow_dispatch`. Der Push auf den Branch ist der Lauf für einen Pull Request im selben Repository.

`publish-npm` schreibt bei einem Tag ins npm-Registry, wenn die Repository-Variable `NPM_PUBLISH` auf `true` steht und das Secret `NPM_TOKEN` gesetzt ist. Ein manueller Lauf von `publish-npm` setzt `NPM_PUBLISH` für diesen Lauf. Das Image heißt `ghcr.io/rbe/ernaehrung`. Ein Tag, der zu `package.json` passt, veröffentlicht es als `X.Y.Z`, `X.Y`, `X` und `latest`. `publish-github` hängt den npm-Tarball und `build/SHA256SUMS` an einen Tag `v*`. Ein manueller `publish-container` auf `master` veröffentlicht `edge` und `sha-<commit>`. Ein manueller Lauf auf einem anderen Branch veröffentlicht `sha-<commit>` und `branch-<name>`.

Node 24 steht einmal als `NODE_VERSION` im Workflow. GHCR-Login, Rechte und `gh release` stehen in der Workflow-Datei.

## Auslieferung

Die App wird als Container-Image `ghcr.io/rbe/ernaehrung` (linux/amd64) ausgeliefert. `npm-package` packt die gebaute Oberfläche in den npm-Tarball. Ein Tag `vX.Y.Z`, der zu `package.json` passt, veröffentlicht das Image und hängt den Tarball an das GitHub-Release.
