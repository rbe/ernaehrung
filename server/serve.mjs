import path from 'node:path'
import { runErnaehrung } from './cli.mjs'
import { filesystemAssets } from './server.mjs'

await runErnaehrung({ readAsset: filesystemAssets(path.resolve('dist')) })
