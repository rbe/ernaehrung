# Verträglichkeitstagebuch

Lokales Ernährungs- und Beschwerdetagebuch. Du trägst Mahlzeiten, Beschwerden und einmal am Tag Stuhlgang, Schlaf und Stress ein. Die Auswertung vergleicht Mahlzeiten mit und ohne ein Merkmal, etwa Zwiebel, Roggenbrot, Bäckerbrötchen, hastig gegessen oder Frühstück vor 7 Uhr. Magen- und Darmbeschwerden werden dabei getrennt betrachtet.

Das Tagebuch liegt als JSON-Datei auf diesem Rechner, standardmäßig unter `data/tagebuch.json`. Git ignoriert den Ordner `data`. Im Repository liegt nur das Programm, keine Tagebuchdaten.

Dazu gehört ein Essensplaner: wer wann in welcher Wohnung ist, was dort gekocht wird, wer was isst und was dafür eingekauft wird.

Das Tagebuch ersetzt keine ärztliche Untersuchung. Die Auswertung zeigt Zusammenhänge, keine Ursachen.

## Installieren

### Container

Die App wird als Image `ghcr.io/rbe/foodie` (linux/amd64 und linux/arm64) ausgeliefert.

```sh
podman pull ghcr.io/rbe/foodie:latest
mkdir -p data
podman run -d --name foodie \
  -p 127.0.0.1:8446:8443 \
  -e FOODIE_FILE=/app/data/tagebuch.json \
  -v "$PWD/data:/app/data:Z" \
  ghcr.io/rbe/foodie:latest
```

Danach https://127.0.0.1:8446 öffnen. Das Server-Zertifikat ist self-signed. Der erste Start schreibt es nach `data/tls/cert.pem`, und der Browser fragt, ob er ihm vertrauen soll.

### Checkout

Der Befehl heißt `foodie`. Installation aus einem Checkout:

```sh
npm install -g .
```

Die Pipeline veröffentlicht das Container-Image. Sie legt kein GitHub-Release an.

### Wechsel von ernaehrung zu foodie

Bis Version 1.10.0 hieß das Programm `ernaehrung`. Die Variablen `ERNAEHRUNG_*` wirken nicht mehr, sie heißen jetzt `FOODIE_*`. Der Starter aus `make install` speichert in `~/.local/share/foodie` statt in `~/.local/share/ernaehrung`. Verschiebe die Daten vor dem ersten Start von `foodie`: Beende das alte Programm und führe `make move-names` im Checkout von [OrgMe](https://github.com/rbe/orgme) aus. Der Befehl bricht ab, wenn es den neuen Ordner schon gibt.

## Essensplaner

Beim ersten Öffnen von „Wochenplan“ führt die Einrichtung durch Personen, Wohnungen und Profile.

Alle Seiten speichern eine Änderung sofort, auch das Tagebuch. Neben dem Formular steht „Gespeichert.“ oder der Fehler mit einem Knopf für einen neuen Versuch. Nur eine neue Person, eine neue Wohnung, ein neues Profil und ein neues Rezept legst du mit „Anlegen“ an. Die Seiten:

- **Tag planen**: Frühstück, Mittagessen, Abendessen und Snacks für einen Tag in einer Wohnung. Die Seite öffnet den heutigen Tag. Oben wechselst du den Tag und die Wohnung und hakst an, wer da ist. Neben einer Zutat steht, ob der Kühlschrank genug davon hat. Hat er zu wenig, steht dort die fehlende Menge von der Einkaufsliste.
- **Wochenplan**: wer an welchem Tag in welcher Wohnung ist. Du wählst die Wohnung direkt in der Tabelle. In der Zeile „Mahlzeiten“ öffnet „Planen“ den Tag.
- **Einkaufsliste**: was für die geplanten Mahlzeiten der Woche fehlt, und wer es kauft. Eine Mahlzeit zählt nur, wenn an dem Tag jemand in der Wohnung ist.
- **Kühlschrank**: was in jeder Wohnung schon da ist, mit Menge und Haltbarkeit. Die Einkaufsliste zieht diese Mengen ab: Sind 2 Eier da und 6 nötig, stehen 4 auf der Liste. Ohne Menge, oder wenn die Einheiten nicht zusammenpassen, gilt die Zutat als genug. Was die Tage ab heute brauchen, zählt auch für die Liste einer späteren Woche. Was eine andere Wohnung nach ihren eigenen Mahlzeiten übrig hat, steht zum Mitbringen auf der Liste. Ein- und Mehrzahl und gleiche Lebensmittel wie „Möhre“ und „Karotte“ gelten als derselbe Name. Das Datum ändert die Liste nicht.
- **Rezepte**: Rezepte anlegen, bewerten und in den Plan eintragen.
- **Profile**: was eine Person nicht isst, als Zutaten und als Lebensmittelgruppen. Vier Startprofile sind angelegt.
- **Wohnungen** und **Personen**.

Die Personen gehören diesem Programm. Läuft es in OrgMe, schlägt die Einrichtung die Personen aus OrgMe vor. Übernommen wird ein Name erst mit einem Klick, und zwar mit der Verknüpfung zu dieser Person.

In OrgMe lässt sich jede Person mit einer Person aus OrgMe verknüpfen. Hat eine Person dort denselben Namen, schlägt die Seite „Personen“ sie vor, und ein Klick auf „Verknüpfen“ genügt. Eine andere Person wählst du unter „Bearbeiten“. In OrgMe kannst du eine Verknüpfung auch auf der Seite der Person verschieben oder entfernen. „Entitäten“ zeigt dort die defekten Verknüpfungen.

### Zutaten erkennen

Der Planer erkennt deutsche Zutaten an einer Wortliste im Programm, ohne KI. Wer „Fisch“ ausschließt, bekommt auch bei „Lachsfilet“ einen Konflikt. „Kokosmilch“ zählt nicht als Milch, und „laktosefreie Milch“ enthält keine Laktose. Die Liste kennt nicht jedes Lebensmittel, und englische Namen kennt sie nicht. Prüfe bei einer Allergie jede Zutat selbst.

Auf der Seite „Ernährungsprofile“ stehen unter „Eigene Zutaten“ die Zutaten deiner Rezepte, die die Liste nicht kennt. Dort gibst du ihnen ihre Lebensmittelgruppen. Mit einer KI schlägt ein Knopf die Gruppen vor. Gesendet werden nur die Namen dieser Zutaten, und gespeichert wird nur, was du übernimmst.

### Rezeptvorschläge mit KI

Der Planer schlägt Rezepte für einen Tag vor und passt ein Rezept an die Profile an, jeweils auf Knopfdruck. Das geht mit und ohne OrgMe. Gesendet werden die Angaben der Profile und das Rezept, aber keine Namen von Personen. Neben jedem Knopf steht, an wen die Anfrage geht.

Die KI stellst du einmal im KI-Dienst `rbe/orgme-ai` ein, nicht hier. Er läuft neben diesem Programm:

- **Mit OrgMe** startet OrgMe den KI-Dienst. Die Einstellungen stehen in OrgMe unter Einstellungen → KI-Einstellungen.
- **Ohne OrgMe** startet `make run` ihn mit. Dafür muss sein Image einmal gebaut sein: in einem Checkout von `rbe/orgme-ai` mit `make setup` und `make build`. Die Einstellungen öffnet dort `make run` auf https://127.0.0.1:8451. Auf einem Mac sendet `make run` auch den Schlüssel aus dem Schlüsselbund, mit dem der KI-Dienst deine KI-Schlüssel verschlüsselt.

Eine lokale KI wie Ollama reicht. Eine Cloud-KI antwortet nur, wenn dort der Schalter für foodie an ist. Ohne KI fehlen nur die Vorschläge. Der Befehl `foodie` aus `make install` und das Image allein starten keinen KI-Dienst.

Der Planer schreibt seine Dateien in den Ordner `planer` neben der Tagebuchdatei, also standardmäßig nach `data/planer/`. Ist eine dieser Dateien beschädigt, nennt die App die Datei und ändert sie nicht.

## Assistent von OrgMe

Läuft das Programm in OrgMe, kann der Assistent dort das Tagebuch, die Auswertung und den Essensplaner lesen. Er kann auch Mahlzeiten und Tage eintragen, ändern und löschen, Rezepte pflegen, Mahlzeiten planen und den Kühlschrank führen. Das geht erst, wenn du in OrgMe unter Einstellungen → KI-Assistent den Schalter „Werkzeuge von foodie“ einschaltest. Neben dem Schalter steht, an welche KI die Daten gehen.

Ist die Seite des Tagebuchs offen, während der Assistent etwas ändert, zeigt sie die Änderung erst nach dem Neuladen.

## HTTP-Client

Ein anderes Programm auf diesem Rechner spricht das Tagebuch über `GET` und `PUT /api/tagebuch` an, einzelne Mahlzeiten und Tage über die Routen unter `/api/tagebuch/`, den Essensplaner über die Routen unter `/api/planer/`. Eine Anfrage an die KI ist ein Job: Die Route antwortet mit einer `id`, und `GET /jobs/{id}` liefert den Stand. Das Client-Paket kennt nur das Tagebuch. Der Vertrag steht in `shared/openapi.json`. Der Build schreibt die TypeScript-Typen nach `shared/types.ts`. Server und Client prüfen jede Anfrage und jede Antwort dagegen.

Das Paket heißt `@rbe/foodie-client`. Der Workflow `.github/workflows/publish-client.yml` packt es, legt ein GitHub-Release an und veröffentlicht es bei GitHub Packages. Auslöser sind ein manueller Lauf und Tags `client-v*`. Dieser Workflow ist nicht die App-Pipeline.

Nach dem ersten Release, in der `package.json` des anderen Repos:

```json
"@rbe/foodie-client": "2.0.0"
```

Dazu in `.npmrc`:

```
@rbe:registry=https://npm.pkg.github.com
```

Ohne Anmeldedienst hat die API keine Authentifizierung. Der Server bindet standardmäßig nur an 127.0.0.1.

## Aus einem Checkout starten

```sh
make dev
```

`make setup` installiert mit `npm ci` im Node-24-Image, lässt `npm audit` als Warnung laufen und packt `node_modules`. `make test` führt die Tests in diesem Image aus. `make coverage` schreibt den Coverage-Bericht nach `build/coverage/`. `make format` prüft mit Prettier, `make lint` prüft mit ESLint. `make help` zeigt alle Targets.

`make dev` startet den Quelltext in Podman. Der Rechner braucht dafür kein Node. Der Entwicklungsserver läuft auf http://127.0.0.1:5174 und nutzt die Tagebuchdatei `data/tagebuch.json`. Eine geänderte Datei erscheint ohne Build, und Strg-C beendet den Server. `npm run preview` baut die Oberfläche und liefert sie über https://127.0.0.1:4174 aus. Dieser Server nutzt ein self-signed Zertifikat, `data/tls/cert.pem` und `data/tls/key.pem`, und legt das Paar an, wenn es fehlt. Ein abgelaufenes Paar wird ersetzt. `--cert` und `--key` (oder `FOODIE_TLS_CERT` und `FOODIE_TLS_KEY`) wählen andere Dateien.

```sh
foodie --help
foodie --port 4174 --file data/tagebuch.json
```

`PORT` und `FOODIE_FILE` setzen dieselben Werte. Der Port 4174 ist so gewählt, dass die App neben [Bookmarks](https://github.com/rbe/bookmarks) auf 4173 laufen kann.

## Daten

Unter „Daten“ in der App:

- **Exportieren** als CSV (Semikolon, UTF-8, öffnet sich in Excel oder Numbers) oder als JSON mit allen Feldern.
- **Importieren** aus dem CSV-Export des Claude-Artefakts oder aus einer JSON-Sicherung dieser App. Mahlzeiten, die schon im Tagebuch stehen, werden übersprungen. Leere Tagesfelder werden ergänzt, nichts wird gelöscht.

Die Datei `data/tagebuch.json` lässt sich auch direkt sichern oder von Hand lesen. Das Formular speichert nur die Felder, die du geändert hast. Ein zweites Browserfenster oder der Assistent überschreibt deshalb nichts anderes. Der Import schreibt die ganze Datei. Hat sie sich seit dem Laden geändert, wird nichts überschrieben, und die App bittet ums Neuladen.

## Podman

Podman und make reichen. Node.js und TypeScript werden auf dem Rechner nicht gebraucht. `make build` baut die Oberfläche im Node-Image und schreibt `build/dist`. Das `Containerfile` kopiert nur `build/dist`.

```sh
make build
make run
```

Danach https://127.0.0.1:8446 öffnen. `make run` baut das Image aus `build/dist` und startet es im Hintergrund in einem Pod, zusammen mit dem KI-Dienst, wenn dessen Image da ist. `make stop` stoppt und entfernt den Pod. Das Tagebuch ist `data/tagebuch.json` in diesem Ordner und wird in den Container eingebunden. Das self-signed Zertifikat landet ebenfalls in `data/tls/`. `make run HOST_PORT=9000` nutzt einen anderen Port.

**Anmelden.** Ohne den Anmeldedienst kann jedes Programm auf diesem Rechner das Tagebuch lesen. Mit ihm kann es nur der angemeldete Browser. Dafür muss das Image von [rbe/orgme-login](https://github.com/rbe/orgme-login) einmal gebaut sein (dort `make build`). Dann startet `make run` den Dienst und zeigt einen Anmelde-Link. `make sign-in` zeigt einen neuen. "Abmelden" in der Seitenleiste öffnet die Seite des Dienstes. Sie meldet diesen Browser oder alle Browser ab. Foodie folgt innerhalb einer Minute. Die Anmeldung gilt nur auf Port 8446 und nicht mit `make dev` oder dem Starter aus `make install`.

`make help` listet die Targets. Eine Beschreibung, die mit "Match CI" beginnt, ist ein Schritt des GitHub-Workflows. Laptop und CI teilen sich denselben Befehl. Podman ist die einzige Container-Engine.

```sh
make ci
```

`make ci` führt lokal `setup`, `build`, `test`, `docs` und `report` aus und veröffentlicht nichts. Die Abhängigkeiten stehen unter Pipeline. `make docs` schreibt HTML nach `build/docs`.

`make demo-data` schreibt ein erfundenes Tagebuch, einen erfundenen Essensplan und eine CSV-Datei für den Import nach `build/demo`, zum Testen ohne eigene Daten. `make demo-data` von `rbe/orgme` ruft das Target für die Testdaten von OrgMe auf.

## Pipeline

Ein Workflow, `.github/workflows/ci.yml`. Jeder Job ruft das Makefile-Target mit demselben Namen auf.

Die Jobs, in dieser Reihenfolge: `setup`, dann `build`, `test` und `docs` nebeneinander, dann `publish-container`, dann `report`.

`setup` beginnt mit `cleanup-actions-artifacts`, installiert die Abhängigkeiten mit `npm ci` im Image Node 24, führt `npm audit` aus und packt `node_modules`. Meldungen von `npm audit` bleiben eine Warnung. Der Job gibt das Abhängigkeitsarchiv weiter. `build` und `test` laden es, auf einem Push und wenn `workflow_dispatch` sie oder `publish-container` auswählt. `make build` schreibt `build/dist`, baut daraus das Image und prüft es. `publish-container` baut das Image für beide Plattformen aus diesem `build/dist`.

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

Die Linien sind die `needs`-Einträge. `build`, `test` und `docs` laufen nebeneinander, sobald `setup` fertig ist. `docs` braucht nur `setup`. `build` baut das Image und prüft es mit Podman. `test` schreibt Coverage und Testergebnis nach `build/`. `docs` schreibt HTML aus `docs/` nach `build/docs`. Diese HTML-Dateien sind nicht Teil des Images.

`publish-container` wartet auf `build` und `test` und lädt `build/dist` aus `build`. Es baut daraus das Image für beide Plattformen. Das `Containerfile` kompiliert nichts. `workflow_dispatch` startet `publish-container` von Hand. Ein Push auf den Default-Branch `main` startet es nur, wenn die Repository-Variable `AUTO_PUBLISH` den Wert `true` hat, und erst nachdem `build` und `test` erfolgreich waren. Ein Tag-Push startet keinen Lauf und veröffentlicht nicht. Jeder andere Branch überspringt `publish-container`. Beim manuellen Lauf laufen `setup`, `build` und `test` mit. Auf `main` taggt der Lauf die Version und `latest` und behält danach diesen Lauf und die nächstniedrigere Laufnummer auf derselben Zeile. Ein manueller Lauf von einem anderen Ref taggt nur die Version: `latest` bleibt, und `cleanup-container-versions` löscht nichts.

`report` ist der letzte Job. Er läuft nach `publish-container` und auch dann, wenn `publish-container` übersprungen wurde oder fehlschlägt. Er sammelt Make- und Skript-Logs, Testergebnis, Coverage und das Publish-Ergebnis in das Artefakt `report`. Darin stehen die Image-Tags, ob gepusht, übersprungen oder fehlgeschlagen wurde, und der Grund. Fehlen Coverage und Testergebnis, steht das im Report, und der übrige Lauf wird trotzdem gesammelt. Hat `test` Dateien geschrieben und `report` kann sie nicht laden, schlägt `report` fehl, nachdem es aufgeschrieben hat, was da ist.

Das Image heißt `ghcr.io/rbe/foodie`. Eine Veröffentlichung auf dem Default-Branch trägt `<version>-<lauf>`, zum Beispiel `1.0.0-42`, und `latest`. Eine manuelle Veröffentlichung von einem anderen Ref trägt nur `<version>-<lauf>`. `<version>` ist der nächste erreichbare Tag `vX.Y.Z` auf dem Commit, ohne führendes `v`. `<lauf>` ist die GitHub-Laufnummer. Es gibt kein `edge`-Tag, kein `sha`-Tag und kein bloßes Versions-Tag. Fehlt ein erreichbarer Tag `vX.Y.Z`, oder liegt ein Pre-Release-Tag näher, schlägt die Veröffentlichung fehl. Die Pipeline legt kein GitHub-Release an.

Nach einem erfolgreichen Push auf dem Default-Branch behält `cleanup-container-versions` diesen Lauf und die nächstniedrigere Laufnummer auf derselben `MAJOR.MINOR.PATCH`-Zeile. Eine Version, die noch `latest` oder ein anderes Tag als `MAJOR.MINOR.PATCH-<run>` trägt, bleibt. Fehlt das GHCR-Paket, ist die Liste leer und es wird nichts gelöscht. Außerhalb des Default-Branches, oder wenn die Veröffentlichung übersprungen wird oder fehlschlägt, wird nichts gelöscht.

Node 24 steht einmal als `NODE_VERSION` im Workflow. Der GHCR-Login ist `make login`. Das Recht `packages: write` steht in der Workflow-Datei. CI startet bei einem Branch-Push und bei `workflow_dispatch`. Ein Tag-Push startet keinen Lauf. Der Push auf den Branch ist der Lauf für einen Pull Request im selben Repository. Zwischenjobs behalten Artefakte einen Tag, `report` und die gerenderte Doku 14 Tage.

## Auslieferung

Die App wird als Container-Image `ghcr.io/rbe/foodie` (linux/amd64 und linux/arm64) ausgeliefert. Ein manueller Lauf auf `main` (oder ein Push auf `main` mit `AUTO_PUBLISH=true`) veröffentlicht `<version>-<lauf>` und `latest`. Ein manueller `publish-container`-Lauf von einem anderen Ref veröffentlicht nur `<version>-<lauf>`. Ein Tag-Push veröffentlicht nicht. Es gibt kein GitHub-Release.

## Das ursprüngliche Artefakt

`artifact/vertraeglichkeitstagebuch.html` ist die erste Fassung des Tagebuchs als Claude-Artefakt. Sie läuft nur innerhalb von Claude, weil sie dort ihren Speicher bekommt, und enthält selbst keine Tagebuchdaten. Die App in diesem Repository ist ihr lokaler Nachfolger mit derselben Oberfläche, denselben Merkmalen und demselben CSV-Format.

## Quellen in der Anleitung

- Li, Loponen & Gänzle (2020): Fructanabbau beim Brotbacken mit Hefe- und Sauerteig. [doi:10.1021/acs.jafc.0c02313](https://doi.org/10.1021/acs.jafc.0c02313)
- Brouns et al. (2022): Übersicht zu Weizen, Gluten und Fructanen bei Reizdarm. [doi:10.1111/nbu.12551](https://doi.org/10.1111/nbu.12551)
