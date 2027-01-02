import path from 'node:path'
import { AI_CLIENT_DIR_VARIABLE, createAiService } from './planer/ai-service.mjs'
import { plannerFolder } from './planer/files.mjs'
import { createPlanner } from './planer/planner-api.mjs'
import { createStore } from './tagebuch-api.mjs'
import { createLoginGate } from './login-gate.mjs'
import { loginClientFolder, loginService } from './login-service.mjs'
import { startServer } from './server.mjs'
import {
  hasBearerToken,
  loadToken,
  packageVersion,
  subsystemCertFile,
  subsystemDiaryFile,
  subsystemFolder,
  subsystemKeyFile,
  SUBSYSTEM_NAME,
  SUBSYSTEM_PORT,
} from './subsystem.mjs'
import { ensureServerCertificate } from './tls-cert.mjs'

export function helpText() {
  return `foodie — lokales Verträglichkeitstagebuch

Aufruf:
  foodie [--host 127.0.0.1] [--port 4174] [--file data/tagebuch.json]

Optionen:
  --host      Adresse, an die der Server bindet. Standard: 127.0.0.1
  --port      Port. Standard: 4174, oder PORT
  --file      JSON-Datei mit dem Tagebuch. Standard: data/tagebuch.json, oder FOODIE_FILE
  --cert      PEM-Zertifikat. Standard: data/tls/cert.pem, oder FOODIE_TLS_CERT
  --key       PEM-Schlüssel. Standard: data/tls/key.pem, oder FOODIE_TLS_KEY
  -h, --help  Diese Hilfe anzeigen

Das Tagebuch bleibt in der gewählten Datei auf diesem Rechner.
Der Essensplaner legt seine Dateien in den Ordner planer neben dieser Datei.
HTTPS nutzt ein self-signed Zertifikat. Es wird angelegt, wenn Zertifikat und Schlüssel fehlen, und ersetzt, wenn es abläuft.

KI für die Rezeptvorschläge:
  ORGME_AI_CLIENT_DIR
    Ordner mit token und cert.pem, den der KI-Dienst (rbe/orgme-ai) für dieses
    Programm schreibt. „make run“ setzt ihn. Ohne ihn gibt es keine Vorschläge.
  ORGME_AI_URL
    Andere Adresse des KI-Dienstes. Standard: https://127.0.0.1:4175

Unter OrgMe:
  ORGME_SUBSYSTEM_DIR
    Das Tagebuch ist tagebuch.json in diesem Ordner. Der Server hört dann nur
    mit HTTPS auf 127.0.0.1:4174. Das Zertifikat ist tls/cert.pem, der
    Schlüssel tls/key.pem in diesem Ordner. Fehlen beide Dateien oder ist
    das Zertifikat abgelaufen, legt der Server ein neues self-signed Paar an.
    Der Planer-Ordner ist dann planer in diesem Ordner.
    Die Variable gilt vor --host, --port, --file, PORT, FOODIE_FILE und
    den TLS-Optionen.
  ORGME_TOKEN_FILE
    Jede Anfrage braucht Authorization: Bearer <Token>.
    Fehlt die Datei, legt der Server ein neues Token mit Modus 0600 an.

Mit dem Anmeldedienst rbe/orgme-login:
  ORGME_LOGIN_CLIENT_DIR
    Ordner clients/foodie des Dienstes. Die Anmeldung läuft dann dort.
    Unter OrgMe hat die Variable keine Wirkung.
  ORGME_LOGIN_URL
    Adresse des Dienstes für diesen Server.
    Standard: https://host.containers.internal:8453`
}

function take(argv, index, flag) {
  const value = argv[index]
  if (value == null || value.startsWith('-')) throw new Error(`Wert fehlt für ${flag}`)
  return value
}

export function parseFoodieArgs(argv, env = process.env) {
  let host = '127.0.0.1'
  let port = env.PORT ? Number(env.PORT) : 4174
  let file = env.FOODIE_FILE || path.join('data', 'tagebuch.json')
  let cert = env.FOODIE_TLS_CERT || path.join('data', 'tls', 'cert.pem')
  let key = env.FOODIE_TLS_KEY || path.join('data', 'tls', 'key.pem')
  let help = false

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') {
      help = true
    } else if (arg === '--host') {
      host = take(argv, (i += 1), arg)
    } else if (arg === '--port') {
      port = Number(take(argv, (i += 1), '--port'))
    } else if (arg === '--file') {
      file = take(argv, (i += 1), '--file')
    } else if (arg === '--cert') {
      cert = take(argv, (i += 1), arg)
    } else if (arg === '--key') {
      key = take(argv, (i += 1), arg)
    } else if (arg.startsWith('--host=')) {
      host = arg.slice('--host='.length)
    } else if (arg.startsWith('--port=')) {
      port = Number(arg.slice('--port='.length))
    } else if (arg.startsWith('--file=')) {
      file = arg.slice('--file='.length)
    } else if (arg.startsWith('--cert=')) {
      cert = arg.slice('--cert='.length)
    } else if (arg.startsWith('--key=')) {
      key = arg.slice('--key='.length)
    } else {
      throw new Error(`Unbekanntes Argument: ${arg}`)
    }
  }

  if (!host) throw new Error('Wert fehlt für --host')
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`Ungültiger Port: ${port}`)
  if (!file) throw new Error('Wert fehlt für --file')
  if (!cert) throw new Error('Wert fehlt für --cert')
  if (!key) throw new Error('Wert fehlt für --key')
  return {
    host,
    port,
    file: path.resolve(file),
    cert: path.resolve(cert),
    key: path.resolve(key),
    help,
  }
}

/**
 * Applies ORGME_SUBSYSTEM_DIR (rule 12 of the contract, docs/adr/ADR-0010.md).
 * Without the variable the options stay as the flags set them.
 */
export function applySubsystemFolder(options, env = process.env) {
  const folder = subsystemFolder(env)
  if (!folder) return options
  return {
    ...options,
    host: '127.0.0.1',
    port: SUBSYSTEM_PORT,
    file: subsystemDiaryFile(folder),
    cert: subsystemCertFile(folder),
    key: subsystemKeyFile(folder),
  }
}

// A planner that cannot write its profiles must not stop the diary.
function seedPlanner(planner) {
  try {
    planner.seed()
  } catch (error) {
    console.error(
      `Die Startprofile wurden nicht in den Planer-Ordner ${planner.dir} geschrieben (${error.code ?? error.name}). ` +
        'Der Planer startet ohne sie.',
    )
  }
}

/** The gate of the login service, or null when nobody signs in: without the variable, and under OrgMe. */
export function loginGate(env, token) {
  const folder = loginClientFolder(env)
  if (!folder || subsystemFolder(env)) return null
  const service = loginService({ app: SUBSYSTEM_NAME, folder, env })
  const hasToken = (req) => token !== null && hasBearerToken(req.headers.authorization, token)
  return createLoginGate({ app: SUBSYSTEM_NAME, service, hasToken })
}

async function listen(options, store, planner, readAsset, access) {
  const tls = ensureServerCertificate({ certPath: options.cert, keyPath: options.key })
  if (tls.wrote) console.log(`Self-signed Zertifikat ${options.cert}`)
  return startServer({
    host: options.host,
    port: options.port,
    store,
    planner,
    readAsset,
    cert: tls.cert,
    key: tls.key,
    ...access,
    version: packageVersion(),
  })
}

export async function runFoodie({ argv = process.argv.slice(2), env = process.env, readAsset } = {}) {
  let options
  try {
    options = parseFoodieArgs(argv, env)
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
  if (options.help) {
    console.log(helpText())
    return null
  }
  if (readAsset('index.html') == null) {
    console.error('Die gebaute Oberfläche fehlt (index.html). Im Checkout zuerst npm run build ausführen.')
    process.exit(1)
  }

  options = applySubsystemFolder(options, env)

  let token
  let mayPass
  try {
    const loaded = loadToken(env)
    token = loaded?.token ?? null
    if (loaded?.wrote) console.log(`Neue Token-Datei ${loaded.file}`)
    mayPass = loginGate(env, token)
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }

  const store = createStore(options.file)
  const ai = createAiService(env)
  const planner = createPlanner(plannerFolder(options.file), ai)
  seedPlanner(planner)
  let server
  try {
    server = await listen(options, store, planner, readAsset, { token, mayPass })
  } catch (error) {
    console.error(error.code === 'EADDRINUSE' ? `Port ${options.port} ist schon belegt` : error.message)
    process.exit(1)
  }

  const address = server.address()
  console.log(`Tagebuch unter https://${options.host}:${address.port}`)
  console.log(`Planer-Ordner ${planner.dir}`)
  console.log(
    ai.folder ? `KI-Dienst mit dem Ordner ${ai.folder}` : `Ohne KI: ${AI_CLIENT_DIR_VARIABLE} ist nicht gesetzt`,
  )
  const stop = () => process.exit(0)
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  return server
}
