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

Das Paket liegt nicht im öffentlichen npm-Registry. Die Veröffentlichung dort ist im Release-Workflow vorbereitet und bleibt aus, bis die Repository-Variable `NPM_PUBLISH` auf `true` steht und das Secret `NPM_TOKEN` gesetzt ist.

## Aus einem Checkout starten

```sh
npm install
npm start
```

`make install` installiert dieselben Abhängigkeiten wie CI (`npm ci`). `make test` führt die Tests aus.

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
make build
make run
```

Danach https://127.0.0.1:4174 öffnen. `make run` startet den Container im Hintergrund, `make stop` stoppt und entfernt ihn. Das Tagebuch ist `data/tagebuch.json` in diesem Ordner und wird in den Container eingebunden. Das self-signed Zertifikat landet ebenfalls in `data/tls/`. `make run PORT=9000` nutzt einen anderen Port. `make help` listet die Targets. `build`, `run` und `stop` brauchen nur Podman. Die anderen Targets prüfen den Host oder bauen mit Docker und brauchen Node.js 24 beziehungsweise Docker.

## GitHub Container Registry

CI, Container und Release sind getrennte Workflows. Die Linux-Prüfungen und der Image-Build sind wiederverwendbare Workflows, und jedes Ereignis ruft jeden davon genau einmal auf.

Bei einem Pull Request führt CI die Prüfungen einmal aus (`make install`, `make test`, `make package-binary`, `make smoke-binary` und `make smoke-pack`). Container baut das Image einmal mit `make docker-build`, prüft es mit `make smoke-image` und veröffentlicht nichts.

Auf `master` laufen dieselben Prüfungen. Container baut das Image, prüft es und veröffentlicht genau dieses Image als `ghcr.io/rbe/ernaehrung:edge` und `ghcr.io/rbe/ernaehrung:sha-<commit>`.

Ein Tag `vX.Y.Z`, der zu `package.json` passt, führt die Linux-Prüfungen über Release aus, baut dann das macOS-Binary und den npm-Tarball und legt das GitHub-Release an. Container veröffentlicht `X.Y.Z`, `X.Y`, `X` und `latest`.

```sh
podman pull ghcr.io/rbe/ernaehrung:latest
```

Das veröffentlichte Image ist `linux/amd64`. Prüfungen und Image nutzen Node 24.

## Paketieren

```sh
make install
make test
make package-binary
```

`make test` führt `npm test` aus. `make package-binary` führt `npm run package:binary` aus und schreibt ein einzelnes Binary für die aktuelle Plattform nach `build/ernaehrung`. Unter macOS schreibt `make build-macos` das Binary `build/ernaehrung-macos` für Apple silicon. `make host` führt Installation, Tests, Binary und den Smoke-Test des gepackten CLI nacheinander aus.

## Das ursprüngliche Artefakt

`artifact/vertraeglichkeitstagebuch.html` ist die erste Fassung des Tagebuchs als Claude-Artefakt. Sie läuft nur innerhalb von Claude, weil sie dort ihren Speicher bekommt, und enthält selbst keine Tagebuchdaten. Die App in diesem Repository ist ihr lokaler Nachfolger mit derselben Oberfläche, denselben Merkmalen und demselben CSV-Format.

## Quellen in der Anleitung

- Li, Loponen & Gänzle (2020): Fructanabbau beim Brotbacken mit Hefe- und Sauerteig. [doi:10.1021/acs.jafc.0c02313](https://doi.org/10.1021/acs.jafc.0c02313)
- Brouns et al. (2022): Übersicht zu Weizen, Gluten und Fructanen bei Reizdarm. [doi:10.1111/nbu.12551](https://doi.org/10.1111/nbu.12551)
