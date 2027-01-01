import { EmptyState, PageHead } from '@rbe/orgme-ui'
import { useCallback } from 'react'
import { useTexts } from '../language'
import { FRIDGE_TEXTS } from './fridge.texts'
import { FridgeCard } from './FridgeCard'
import { plannerPage, usePlanner } from './page'
import { LoadView } from './parts'
import { useLoad } from './useLoad'

function Fridge() {
  const api = usePlanner()
  const texts = useTexts(FRIDGE_TEXTS)
  const load = useLoad(useCallback(() => api.listFlats(), [api]))
  return (
    <>
      <PageHead title={texts.title} sub={texts.sub} />
      <LoadView load={load}>
        {(flats) =>
          flats.length === 0 ? (
            <>
              <EmptyState>{texts.noFlat}</EmptyState>
              <a href="wohnungen">{texts.toFlats}</a>
            </>
          ) : (
            <>
              <p className="ui-note">{texts.howItCounts}</p>
              {flats.map((flat) => (
                <FridgeCard key={flat.id} flat={flat} onChanged={load.reload} />
              ))}
            </>
          )
        }
      </LoadView>
    </>
  )
}

export const FridgePage = plannerPage(Fridge)
