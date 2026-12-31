import { Badge, Btn, Card, EmptyState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { Flat } from '../../shared/types'
import { FlatDialog, type FlatDraft } from './FlatDialog'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { FLAT_TEXTS } from './flats.texts'
import { LABELS } from './labels'
import { plannerPage, usePlanner } from './page'
import { ActionBtn, LoadView, SaveProblem } from './parts'
import { useLoad } from './useLoad'
import { useSave } from './useSave'

function Flats() {
  const api = usePlanner()
  const texts = useTexts(FLAT_TEXTS)
  const common = useTexts(COMMON)
  const labels = useTexts(LABELS)
  const load = useLoad(useCallback(() => api.listFlats(), [api]))
  const remove = useSave()
  const [editing, setEditing] = useState<FlatDraft | null>(null)

  async function deleteFlat(flat: Flat) {
    if (remove.pending || !window.confirm(texts.confirmDelete(flat.name))) return
    await remove.run(async () => {
      await api.deleteFlat(flat.id)
      await load.reload()
    })
  }

  return (
    <>
      <PageHead title={texts.title} sub={texts.sub}>
        <Btn onClick={() => setEditing({ name: '', type: 'home', isPrimary: false })}>{texts.newFlat}</Btn>
      </PageHead>
      <SaveProblem save={remove} />
      <LoadView load={load}>
        {(flats) =>
          flats.length === 0 ? (
            <EmptyState>{texts.none}</EmptyState>
          ) : (
            <ul className="ernaehrung-planer-list">
              {flats.map((flat) => (
                <li key={flat.id}>
                  <Card>
                    <div className="ernaehrung-planer-split">
                      <div>
                        <strong>{flat.name}</strong> <Badge>{labels.flatType[flat.type]}</Badge>{' '}
                        {flat.isPrimary && <Badge tone="accent">{texts.primary}</Badge>}
                        {flat.address && <p className="ui-sub">{flat.address}</p>}
                        {flat.notes && <p className="ui-sub">{flat.notes}</p>}
                      </div>
                      <span className="ernaehrung-planer-row">
                        <Btn
                          variant="secondary"
                          aria-label={common.editNamed(flat.name)}
                          onClick={() => setEditing(flat)}
                        >
                          {common.edit}
                        </Btn>
                        <ActionBtn
                          variant="ghost"
                          aria-label={common.deleteNamed(flat.name)}
                          busy={remove.pending}
                          onClick={() => void deleteFlat(flat)}
                        >
                          {common.delete}
                        </ActionBtn>
                      </span>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )
        }
      </LoadView>
      {editing && <FlatDialog flat={editing} onClose={() => setEditing(null)} onSaved={load.reload} />}
    </>
  )
}

export const FlatsPage = plannerPage(Flats)
