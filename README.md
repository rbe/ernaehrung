# Verträglichkeitstagebuch

Lokales Ernährungs- und Beschwerdetagebuch. Du trägst Mahlzeiten, Beschwerden und einmal am Tag Stuhlgang, Schlaf und Stress ein. Die Auswertung vergleicht Mahlzeiten mit und ohne ein Merkmal, etwa Zwiebel, Roggenbrot, Bäckerbrötchen, hastig gegessen oder Frühstück vor 7 Uhr. Magen- und Darmbeschwerden werden dabei getrennt betrachtet.

Das Tagebuch liegt als JSON-Datei auf diesem Rechner, standardmäßig unter `data/tagebuch.json`. Git ignoriert den Ordner `data`. Im Repository liegt nur das Programm, keine Tagebuchdaten.

Das Tagebuch ersetzt keine ärztliche Untersuchung. Die Auswertung zeigt Zusammenhänge, keine Ursachen.

## Installieren

### Container

Die App wird als Image `ghcr.io/rbe/ernaehrung` (linux/amd64) ausgeliefert.

```sh
podman pull ghcr.io/rbe/ernaehrung:latest
mkdir -p data
podman run -d --name ernaehrung \
  -p 127.0.0.1:4174:4174 \
  -e PORT=4174 \
  -e ERNAEHRUNG_FILE=/app/data/tagebuch.json \
  -v "$PWD/data:/app/data:Z" \
  ghcr.io/rbe/ernaehrung:latest
```

Danach https://127.0.0.1:4174 öffnen. Das Server-Zertifikat ist self-signed. Der erste Start schreibt es nach `data/tls/cert.pem`, und der Browser fragt, ob er ihm vertrauen soll.

### npm

Der Befehl heißt `ernaehrung`. Installation aus einem Checkout:

```sh
npm install -g .
```

Die Pipeline veröffentlicht kein GitHub-Release. Das Paket liegt nicht im öffentlichen npm-Registry, solange die Repository-Variable `NPM_PUBLISH` nicht auf `true` steht. Der Job `publish-npm` veröffentlicht es dann auf `master` oder `main` und bei einem Tag `vX.Y.Z`, wenn das Secret `NPM_TOKEN` gesetzt ist. Ein manueller Lauf genau dieses Jobs veröffentlicht auch ohne die Variable.

## Aus einem Checkout starten

```sh
npm install
npm start
```

`make setup` prüft einen Tag `v*` gegen `package.json`, installiert mit `npm ci` im Node-24-Image und lässt `npm audit` als Warnung laufen. `make test` führt die Tests in diesem Image aus und schreibt den Coverage-Bericht und die Testergebnisse nach `build/`.

Der Entwicklungsserver läuft auf http://127.0.0.1:5174. `npm run preview` baut die Oberfläche und liefert sie über https://127.0.0.1:4174 aus. Dieser Server nutzt ein self-signed Zertifikat, `data/tls/cert.pem` und `data/tls/key.pem`, und legt das Paar an, wenn es fehlt. Ein abgelaufenes Paar wird ersetzt. `--cert` und `--key` (oder `ERNAEHRUNG_TLS_CERT` und `ERNAEHRUNG_TLS_KEY`) wählen andere Dateien.

```sh
ernaehrung --help
ernaehrung --port 4174 --file data/tagebuch.json
```

`PORT` und `ERNAEHRUNG_FILE` setzen dieselben Werte. Der Port 4174 ist so gewählt, dass die App neben dem [Dashboard](https://github.com/rbe/dashboard) auf 4173 laufen kann.

## Daten

Unter „Daten“ in der App:

- **Exportieren** als CSV (Semikolon, UTF-8, öffnet sich in Excel oder Numbers) oder als JSON mit allen Feldern.
- **Importieren** aus dem CSV-Export des Claude-Artefakts oder aus einer JSON-Sicherung dieser App. Mahlzeiten, die schon im Tagebuch stehen, werden übersprungen. Leere Tagesfelder werden ergänzt, nichts wird gelöscht.

Die Datei `data/tagebuch.json` lässt sich auch direkt sichern oder von Hand lesen. Beim Speichern prüft der Server, ob sich die Datei seit dem Laden geändert hat, zum Beispiel durch ein zweites Browserfenster. Dann wird nichts überschrieben, und die App bittet ums Neuladen.

## Podman

Podman und make reichen. Node.js und TypeScript werden auf dem Rechner nicht gebraucht. Das Image installiert sie und baut die Oberfläche.

```sh
make run
```

Danach https://127.0.0.1:4174 öffnen. `make run` baut das Image und startet den Container im Hintergrund, `make stop` stoppt und entfernt ihn. Das Tagebuch ist `data/tagebuch.json` in diesem Ordner und wird in den Container eingebunden. Das self-signed Zertifikat landet ebenfalls in `data/tls/`. `make run PORT=9000` nutzt einen anderen Port.

`make help` listet die Targets. Eine Beschreibung, die mit "Match CI" beginnt, ist ein Schritt des GitHub-Workflows. Laptop und CI teilen sich denselben Befehl. Podman ist die einzige Container-Engine.

```sh
make ci
```

`make ci` führt lokal `setup`, `build`, `test`, `npm-package`, `docs` und `report` aus und veröffentlicht nichts. Die Abhängigkeiten stehen unter Pipeline. `make npm-package` packt die gebaute App aus dem Artefakt von `build`. `make docs` schreibt HTML nach `build/docs`.

## Pipeline

Ein Workflow, `.github/workflows/ci.yml`. Jeder Job ruft das Makefile-Target mit demselben Namen auf. Dieselbe Beschreibung steht in `docs/pipeline.md`. Der Job `docs` rendert sie nach HTML.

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

## Das ursprüngliche Artefakt

`artifact/vertraeglichkeitstagebuch.html` ist die erste Fassung des Tagebuchs als Claude-Artefakt. Sie läuft nur innerhalb von Claude, weil sie dort ihren Speicher bekommt, und enthält selbst keine Tagebuchdaten. Die App in diesem Repository ist ihr lokaler Nachfolger mit derselben Oberfläche, denselben Merkmalen und demselben CSV-Format.

## Quellen in der Anleitung

- Li, Loponen & Gänzle (2020): Fructanabbau beim Brotbacken mit Hefe- und Sauerteig. [doi:10.1021/acs.jafc.0c02313](https://doi.org/10.1021/acs.jafc.0c02313)
- Brouns et al. (2022): Übersicht zu Weizen, Gluten und Fructanen bei Reizdarm. [doi:10.1111/nbu.12551](https://doi.org/10.1111/nbu.12551)
