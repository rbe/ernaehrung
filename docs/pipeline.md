# Pipeline

Ein Workflow, `.github/workflows/ci.yml`. Jeder Job ruft das Makefile-Target mit demselben Namen auf.

Die Jobs, in dieser Reihenfolge: `setup`, dann `build`, `test` und `docs` nebeneinander, dann `publish-container`, dann `report`.

`setup` prüft bei einem Tag `v*`, ob er zur Version in `package.json` passt, installiert die Abhängigkeiten mit `npm ci` im Image Node 24 und führt `npm audit` aus. Meldungen von `npm audit` bleiben eine Warnung. Der Job gibt `node_modules` als Artefakt weiter. `build` und `test` laden dieses Archiv, auf einem Push und wenn `workflow_dispatch` sie oder `publish-container` auswählt. `make build` auf dem Laptop installiert die Abhängigkeiten im eigenen Lauf, wenn `node_modules` fehlt.

```mermaid
flowchart LR
  setup --> build
  setup --> test
  setup --> docsJob[docs]
  build --> publishContainer[publish-container]
  test --> publishContainer
  setup --> report
  build --> report
  test --> report
  docsJob --> report
  publishContainer --> report
```

Die Linien sind die `needs`-Einträge. `build`, `test` und `docs` laufen nebeneinander, sobald `setup` fertig ist. `docs` braucht nur `setup`. `build` baut das Image, prüft es mit Podman und prüft das Linux-Binary `build/ernaehrung` im Node-24-Image. `test` schreibt Coverage und Testergebnis nach `build/`. `docs` schreibt HTML aus `docs/` nach `build/docs`. Diese HTML-Dateien sind nicht Teil des Images.

`publish-container` wartet auf `build` und `test` und lädt das Image-Archiv aus `build`. Es baut das Image nicht erneut. Ein Push auf `master` oder `main` startet `publish-container`, nachdem `build` und `test` erfolgreich waren. Ein Tag `vX.Y.Z`, der zu `package.json` passt, veröffentlicht das Image ebenfalls. Jeder andere Branch überspringt `publish-container`. `workflow_dispatch` kann `publish-container` auswählen, und dieser Lauf veröffentlicht. Dabei laufen `setup`, `build` und `test` mit. Fehlt das Archiv, baut `make publish-container` das Image.

`report` ist der letzte Job. Er läuft nach `publish-container` und auch dann, wenn `publish-container` übersprungen wurde oder fehlschlägt. Er sammelt Make- und Skript-Logs, Testergebnis, Coverage und das Publish-Ergebnis in das Artefakt `report`. Darin stehen die Image-Tags, ob gepusht, übersprungen oder fehlgeschlagen wurde, und der Grund. Fehlen Coverage und Testergebnis, steht das im Report, und der übrige Lauf wird trotzdem gesammelt. Hat `test` Dateien geschrieben und `report` kann sie nicht laden, schlägt `report` fehl, nachdem es aufgeschrieben hat, was da ist.

Das Image heißt `ghcr.io/rbe/ernaehrung`. Ein Tag, der zu `package.json` passt, veröffentlicht es als `X.Y.Z`, `X.Y`, `X` und `latest`. `master` oder `main` veröffentlicht `edge` und `sha-<commit>`. Ein manueller Lauf auf einem anderen Branch veröffentlicht `sha-<commit>` und `branch-<name>`. Die Pipeline legt kein GitHub-Release an. `edge` ist nur ein Image-Tag.

Node 24 steht einmal als `NODE_VERSION` im Workflow. GHCR-Login und das Recht `packages: write` stehen in der Workflow-Datei. CI startet bei einem Branch-Push, einem Tag `v*.*.*` und bei `workflow_dispatch`. Der Push auf den Branch ist der Lauf für einen Pull Request im selben Repository.

## Auslieferung

Die App wird als Container-Image `ghcr.io/rbe/ernaehrung` (linux/amd64) ausgeliefert. Ein Tag `vX.Y.Z`, der zu `package.json` passt, veröffentlicht das Image. Ein Push auf `master` oder `main` veröffentlicht das Image als `edge`. Es gibt kein GitHub-Release.
