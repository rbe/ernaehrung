# Verträglichkeitstagebuch

Lokales Tagebuch für Mahlzeiten, Beschwerden und den Tagesrückblick. Die Auswertung vergleicht Tage mit und ohne ein Merkmal. Sie zeigt Zusammenhänge, keine Ursachen, und ersetzt keine ärztliche Untersuchung.

## Start

Das Image ist `ghcr.io/rbe/ernaehrung` (linux/amd64).

```sh
podman pull ghcr.io/rbe/ernaehrung:latest
```

Danach https://127.0.0.1:4174 öffnen. Das Zertifikat ist self-signed. Der erste Start schreibt es nach `data/tls/cert.pem`.

Aus einem Checkout:

```sh
npm install -g .
ernaehrung --help
```

## Daten

Das Tagebuch liegt standardmäßig in `data/tagebuch.json` auf diesem Rechner. Git ignoriert den Inhalt dieses Ordners. Export und Import bleiben in der App unter „Daten“.
