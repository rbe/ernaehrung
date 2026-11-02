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
  npmPackage --> publishNpm[publish-npm]
  build --> publishContainer[publish-container]
  test --> publishContainer
  setup --> report
  build --> report
  test --> report
  npmPackage --> report
  docsJob --> report
  publishNpm --> report
  publishContainer --> report
```

Die Linien sind die `needs`-Einträge. `build` und `test` laufen nebeneinander, sobald `setup` fertig ist. `build` baut das Image, prüft es mit Podman und prüft das Linux-Binary `build/ernaehrung` im Node-24-Image. `test` schreibt Coverage und Testergebnis nach `build/`. `docs` startet ohne Abhängigkeit und schreibt HTML aus `docs/` nach `build/docs`, neben den anderen Jobs. `npm-package` wartet auf `build` und `test`, lädt das Artefakt `build` und packt die gebaute App. `publish-npm` und `publish-container` starten nebeneinander, sobald der Job mit ihrer Datei fertig ist. Sie warten nicht auf `report`. `publish-npm` lädt den Tarball aus `npm-package`. Auf einem Push wartet `publish-container` auf `build` und `test` und lädt das Image-Archiv aus `build`, wenn dieser Job es abgelegt hat. Ein manueller `publish-container` startet `build`, aber nicht `test`.

`report` ist der letzte Job. Er läuft nach dem Publish und auch dann, wenn das Publish übersprungen wurde. Er sammelt Make- und Skript-Logs, Testergebnis, Coverage und das Publish-Ergebnis in das Artefakt `report`. Darin stehen die Image-Tags, ob gepusht oder übersprungen wurde, und der Grund. Fehlen Coverage und Testergebnis, steht das im Report, und der übrige Lauf wird trotzdem gesammelt. Hat `test` Dateien geschrieben und `report` kann sie nicht laden, schlägt `report` fehl, nachdem es aufgeschrieben hat, was da ist.

Ein Push auf `master` oder `main` startet `publish-container`, nachdem `build` und `test` erfolgreich waren. Jeder andere Branch stoppt vor dem Veröffentlichen. Ein Tag `vX.Y.Z` veröffentlicht das Image ebenfalls. `workflow_dispatch` kann `publish-container` starten, und dieser Lauf veröffentlicht. Dabei läuft `build` mit. Ein manueller `publish-container` lädt das Image-Archiv, wenn `build` in diesem Lauf erfolgreich war. Fehlt das Archiv, baut `make publish-container` das Image. `report` läuft danach auch, wenn das Publish übersprungen wurde. CI startet bei einem Branch-Push, einem Tag `v*.*.*` und bei `workflow_dispatch`. Der Push auf den Branch ist der Lauf für einen Pull Request im selben Repository.

`publish-npm` schreibt auf `master` oder `main` und bei einem Tag ins npm-Registry, wenn die Repository-Variable `NPM_PUBLISH` auf `true` steht und das Secret `NPM_TOKEN` gesetzt ist. Ein manueller Lauf von `publish-npm` setzt `NPM_PUBLISH` für diesen Lauf. Automatisches npm-Publish bleibt an `NPM_PUBLISH` gebunden. Das Image heißt `ghcr.io/rbe/ernaehrung`. Ein Tag, der zu `package.json` passt, veröffentlicht es als `X.Y.Z`, `X.Y`, `X` und `latest`. `master` oder `main` veröffentlicht das Image als `edge` und `sha-<commit>`. Ein manueller Lauf auf einem anderen Branch veröffentlicht `sha-<commit>` und `branch-<name>`. Die Pipeline legt kein GitHub-Release an und aktualisiert kein Release, auch nicht `edge`. `edge` ist nur ein Image-Tag.

Node 24 steht einmal als `NODE_VERSION` im Workflow. GHCR-Login und Rechte stehen in der Workflow-Datei.

## Auslieferung

Die App wird als Container-Image `ghcr.io/rbe/ernaehrung` (linux/amd64) ausgeliefert. `npm-package` packt die gebaute Oberfläche in den npm-Tarball. Ein Tag `vX.Y.Z`, der zu `package.json` passt, veröffentlicht das Image. Ein Push auf `master` oder `main` veröffentlicht das Image als `edge`. Es gibt kein GitHub-Release.
