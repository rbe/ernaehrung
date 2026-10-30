# Verträglichkeitstagebuch

Lokales Ernährungs- und Beschwerdetagebuch. Du trägst Mahlzeiten, Beschwerden und einmal am Tag Stuhlgang, Schlaf und Stress ein. Die Auswertung vergleicht Mahlzeiten mit und ohne ein Merkmal, etwa Zwiebel, Roggenbrot, Bäckerbrötchen, hastig gegessen oder Frühstück vor 7 Uhr. Magen- und Darmbeschwerden werden dabei getrennt betrachtet.

Das Tagebuch liegt als JSON-Datei auf diesem Rechner, standardmäßig unter `data/tagebuch.json`. Git ignoriert den Ordner `data`. Im Repository liegt nur das Programm, keine Tagebuchdaten.

Das Tagebuch ersetzt keine ärztliche Untersuchung. Die Auswertung zeigt Zusammenhänge, keine Ursachen.

## Installieren

### macOS-Binary

Die GitHub-Releases enthalten `ernaehrung-macos`, ein einzelnes Binary für Apple silicon. Node.js wird nicht gebraucht.

```sh
chmod +x ernaehrung-macos
xattr -d com.apple.quarantine ernaehrung-macos
./ernaehrung-macos
```

Danach https://127.0.0.1:4174 öffnen. Das Binary ist ad-hoc signiert. Beim ersten Start kann eine Freigabe unter Systemeinstellungen → Datenschutz & Sicherheit nötig sein. Das Server-Zertifikat ist self-signed. Der erste Start schreibt es nach `data/tls/cert.pem`, und der Browser fragt, ob er ihm vertrauen soll.

### npm

Der Befehl heißt `ernaehrung`. Installation aus einem Checkout:

```sh
npm install -g .
```

Oder aus einem Release-Tarball:

```sh
npm install -g https://github.com/rbe/ernaehrung/releases/download/v1.0.0/ernaehrung-1.0.0.tgz
```

Das Paket liegt nicht im öffentlichen npm-Registry, solange die Repository-Variable `NPM_PUBLISH` nicht auf `true` steht. Der Job `publish-npm` veröffentlicht es dann bei einem Tag `vX.Y.Z`, wenn das Secret `NPM_TOKEN` gesetzt ist. Ein manueller Lauf genau dieses Jobs veröffentlicht auch ohne die Variable.

## Aus einem Checkout starten

```sh
npm install
npm start
```

`make setup` installiert dieselben Abhängigkeiten wie CI (`npm ci` im Node-24-Image) und lässt `npm audit` als Warnung laufen. `make test` führt die Tests in diesem Image aus und schreibt den Coverage-Bericht und die Testergebnisse nach `build/`.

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

`make ci` ist ein Branch-Push und läuft bis `report`: `setup`, `build`, `test`, `npm-package` und `report`. Er veröffentlicht nichts. `make build` baut das Linux-Binary und das Image und prüft beide. Die Prüfungen laufen im Node-24-Image. `make macos-package` ist das Apple-silicon-Binary. Es läuft auf macOS und nutzt Node 24, das schon auf PATH liegt. Es installiert Node nicht.

## GitHub

Ein Workflow, `.github/workflows/ci.yml`, führt die Jobs in dieser Reihenfolge aus: `setup`, `build`, `test`, `npm-package`, `macos-package`, `report`, `publish-npm`, `publish-container`, `publish-github`. Ein Job ruft das Makefile-Target mit demselben Namen auf. Die Jobs geben Artefakte weiter und wiederholen die Arbeit eines früheren Jobs nicht. Trigger, Rechte, Runner, Checkout, GHCR-Login mit `podman login`, Artefakte und `gh release` bleiben in der Workflow-Datei.

Ein Push auf einen Branch läuft bis `report` und veröffentlicht nicht. Ein Tag `vX.Y.Z` läuft durch dieselben Jobs und veröffentlicht danach. `workflow_dispatch` startet genau einen Job auf dem gewählten Ref. Ein manuell gestarteter Publish-Job darf veröffentlichen. Der Workflow lauscht nicht auf `pull_request`, damit ein Pull Request im selben Repository nicht zweimal läuft.

`publish-npm` schreibt ins npm-Registry bei einem Tag nur, wenn die Repository-Variable `NPM_PUBLISH` auf `true` steht. Ein manueller Lauf dieses Jobs ist die Ausnahme. Das Image heißt `ghcr.io/rbe/ernaehrung`.

Ein Tag, der zu `package.json` passt, veröffentlicht das Image als `X.Y.Z`, `X.Y`, `X` und `latest`, und hängt das macOS-Binary und den npm-Tarball an das GitHub-Release. Ein manueller `publish-container` auf `master` veröffentlicht `edge` und `sha-<commit>`. Ein manueller Lauf auf einem anderen Branch veröffentlicht `sha-<commit>` und `branch-<name>`.

```sh
podman pull ghcr.io/rbe/ernaehrung:latest
```

Das veröffentlichte Image ist `linux/amd64`. Prüfungen und Image nutzen Node 24. Dieselbe Hauptversion steht einmal im Workflow. Podman und make brauchen auf dem Rechner kein Node.js.

## Paketieren

```sh
make test
make build
```

`make build` schreibt das Linux-Binary, das CI baut, nach `build/ernaehrung`. Unter macOS schreibt `make macos-package` `build/ernaehrung-macos` für Apple silicon und nutzt Node 24, das schon auf PATH liegt. Ein Tag `vX.Y.Z` (passend zu `package.json`) baut dieses Binary und den npm-Tarball und hängt beide an das GitHub-Release. Derselbe Tag veröffentlicht das Container-Image. `make npm-package` baut den Tarball lokal.

## Das ursprüngliche Artefakt

`artifact/vertraeglichkeitstagebuch.html` ist die erste Fassung des Tagebuchs als Claude-Artefakt. Sie läuft nur innerhalb von Claude, weil sie dort ihren Speicher bekommt, und enthält selbst keine Tagebuchdaten. Die App in diesem Repository ist ihr lokaler Nachfolger mit derselben Oberfläche, denselben Merkmalen und demselben CSV-Format.

## Quellen in der Anleitung

- Li, Loponen & Gänzle (2020): Fructanabbau beim Brotbacken mit Hefe- und Sauerteig. [doi:10.1021/acs.jafc.0c02313](https://doi.org/10.1021/acs.jafc.0c02313)
- Brouns et al. (2022): Übersicht zu Weizen, Gluten und Fructanen bei Reizdarm. [doi:10.1111/nbu.12551](https://doi.org/10.1111/nbu.12551)
