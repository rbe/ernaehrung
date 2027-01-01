# @rbe/foodie-client

HTTP-Client für `GET` und `PUT /api/tagebuch`. Die Typen kommen aus `shared/openapi.json`.

Die API hat keine Authentifizierung. Der Server bindet standardmäßig nur an `127.0.0.1`.

```ts
import { createClient } from '@rbe/foodie-client'

const tagebuch = createClient({ baseUrl: 'https://127.0.0.1:4174' })
const loaded = await tagebuch.getTagebuch()
const saved = await tagebuch.putTagebuch({ data: loaded.data, revision: loaded.revision })
```

Installation aus GitHub Packages, nachdem ein Tag `client-v*` veröffentlicht wurde:

```
@rbe:registry=https://npm.pkg.github.com
```

```json
"@rbe/foodie-client": "2.0.0"
```
