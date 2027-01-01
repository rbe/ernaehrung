import path from 'node:path'
import { runFoodie } from './cli.mjs'
import { filesystemAssets } from './server.mjs'

await runFoodie({ readAsset: filesystemAssets(path.resolve('dist')) })
