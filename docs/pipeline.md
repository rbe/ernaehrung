# Pipeline

Ein Workflow für die App, `.github/workflows/ci.yml`. Jeder Job ruft das Makefile-Target mit demselben Namen auf. Ein eigener Workflow, `.github/workflows/publish-client.yml`, veröffentlicht das Paket `@rbe/ernaehrung-client` bei `workflow_dispatch` und Tags `client-v*`. Er packt den Client, legt ein GitHub-Release an und stellt das Paket bei GitHub Packages bereit. Er schiebt kein Container-Image.

Die Jobs, in dieser Reihenfolge: `setup`, dann `build`, `test` und `docs` nebeneinander, dann `publish-container`, dann `report`.

`setup` beginnt mit `cleanup-actions-artifacts`, installiert die Abhängigkeiten mit `npm ci` im Image Node 24, führt `npm audit` aus und packt `node_modules`. Meldungen von `npm audit` bleiben eine Warnung. Ist der Checkout ein Tag `v*`, prüft der Lauf die Version gegen `package.json`. Der Job gibt das Abhängigkeitsarchiv weiter. `build` und `test` laden es, auf einem Push und wenn `workflow_dispatch` sie oder `publish-container` auswählt. `make build` speichert das Image-Archiv bei jedem Lauf.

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

Die Linien sind die `needs`-Einträge. `build`, `test` und `docs` laufen nebeneinander, sobald `setup` fertig ist. `docs` braucht nur `setup`. `build` baut das Image, prüft es mit Podman und prüft das Linux-Binary `build/ernaehrung` im Node-24-Image. `test` ruft nacheinander `make editorconfig`, `make format`, `make lint`, `make test`, `make integration` und `make coverage` auf. `make coverage` schreibt den Bericht der geänderten Zeilen nach `build/coverage/`. `docs` schreibt HTML aus `docs/` nach `build/docs`. Diese HTML-Dateien sind nicht Teil des Images.

`publish-container` wartet auf `build` und `test` und lädt das Image-Archiv aus `build`. Es baut das Image nicht erneut, wenn das Archiv da ist. `workflow_dispatch` startet `publish-container` von Hand. Ein Push auf den Default-Branch `master` startet es nur, wenn die Repository-Variable `AUTO_PUBLISH` den Wert `true` hat, und erst nachdem `build` und `test` erfolgreich waren. Ein Tag-Push startet keinen Lauf und veröffentlicht nicht. Jeder andere Branch überspringt `publish-container`. Beim manuellen Lauf laufen `setup`, `build` und `test` mit. Auf `master` taggt der Lauf die Version und `latest` und behält danach diesen Lauf und die nächstniedrigere Laufnummer auf derselben Zeile. Ein manueller Lauf von einem anderen Ref taggt nur die Version: `latest` bleibt, und `cleanup-container-versions` löscht nichts.

`report` ist der letzte Job. Er läuft nach `publish-container` und auch dann, wenn `publish-container` übersprungen wurde oder fehlschlägt. Er sammelt Make- und Skript-Logs, Testergebnis, Coverage und das Publish-Ergebnis in das Artefakt `report`. Darin stehen die Image-Tags, ob gepusht, übersprungen oder fehlgeschlagen wurde, und der Grund. Fehlen Coverage und Testergebnis, steht das im Report, und der übrige Lauf wird trotzdem gesammelt. Hat `test` Dateien geschrieben und `report` kann sie nicht laden, schlägt `report` fehl, nachdem es aufgeschrieben hat, was da ist.

Das Image heißt `ghcr.io/rbe/ernaehrung`. Eine Veröffentlichung auf dem Default-Branch trägt `<version>-<lauf>`, zum Beispiel `1.0.0-42`, und `latest`. Eine manuelle Veröffentlichung von einem anderen Ref trägt nur `<version>-<lauf>`. `<version>` ist der nächste erreichbare Tag `vX.Y.Z` auf dem Commit, ohne führendes `v`. `<lauf>` ist die GitHub-Laufnummer. Es gibt kein `edge`-Tag, kein `sha`-Tag und kein bloßes Versions-Tag. Fehlt ein erreichbarer Tag `vX.Y.Z`, oder liegt ein Pre-Release-Tag näher, schlägt die Veröffentlichung fehl. Die Pipeline legt kein GitHub-Release an.

Nach einem erfolgreichen Push auf dem Default-Branch behält `cleanup-container-versions` diesen Lauf und die nächstniedrigere Laufnummer auf derselben `MAJOR.MINOR.PATCH`-Zeile. Eine Version, die noch `latest` oder ein anderes Tag als `MAJOR.MINOR.PATCH-<run>` trägt, bleibt. Fehlt das GHCR-Paket, ist die Liste leer und es wird nichts gelöscht. Außerhalb des Default-Branches, oder wenn die Veröffentlichung übersprungen wird oder fehlschlägt, wird nichts gelöscht.

Node 24 steht einmal als `NODE_VERSION` im Workflow. Der GHCR-Login ist `make login`. Das Recht `packages: write` steht in der Workflow-Datei. CI startet bei einem Branch-Push und bei `workflow_dispatch`. Ein Tag-Push startet keinen Lauf. Der Push auf den Branch ist der Lauf für einen Pull Request im selben Repository. Zwischenjobs behalten Artefakte einen Tag, `report` und die gerenderte Doku 14 Tage.

## Auslieferung

Die App wird als Container-Image `ghcr.io/rbe/ernaehrung` (linux/amd64) ausgeliefert. Ein manueller Lauf auf `master` (oder ein Push auf `master` mit `AUTO_PUBLISH=true`) veröffentlicht `<version>-<lauf>` und `latest`. Ein manueller `publish-container`-Lauf von einem anderen Ref veröffentlicht nur `<version>-<lauf>`. Ein Tag-Push veröffentlicht nicht. Es gibt kein GitHub-Release.
