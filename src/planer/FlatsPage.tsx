import { Badge, Btn, Card, EmptyState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { Flat } from '../../shared/types'
import { FlatDialog, type FlatDraft } from './FlatDialog'
import { FLAT_TYPE_LABEL } from './labels'
import { plannerPage, usePlanner } from './page'
import { ActionBtn, LoadView, SaveProblem } from './parts'
import { useLoad } from './useLoad'
import { useSave } from './useSave'

function Flats() {
  const api = usePlanner()
  const load = useLoad(useCallback(() => api.listFlats(), [api]))
  const remove = useSave()
  const [editing, setEditing] = useState<FlatDraft | null>(null)

  async function deleteFlat(flat: Flat) {
    if (
      remove.pending ||
      !window.confirm(
        `Wohnung „${flat.name}“ löschen? Auch die Anwesenheiten, Mahlzeiten und Reisen dieser Wohnung werden gelöscht.`,
      )
    )
      return
    await remove.run(async () => {
      await api.deleteFlat(flat.id)
      await load.reload()
    })
  }

  return (
    <>
      <PageHead title="Wohnungen" sub="Heimwohnungen und Reisewohnungen.">
        <Btn onClick={() => setEditing({ name: '', type: 'home', isPrimary: false })}>Neue Wohnung</Btn>
      </PageHead>
      <SaveProblem save={remove} />
      <LoadView load={load}>
        {(flats) =>
          flats.length === 0 ? (
            <EmptyState>Noch keine Wohnung angelegt. Lege sie mit „Neue Wohnung“ an.</EmptyState>
          ) : (
            <ul className="ernaehrung-planer-list">
              {flats.map((flat) => (
                <li key={flat.id}>
                  <Card>
                    <div className="ernaehrung-planer-split">
                      <div>
                        <strong>{flat.name}</strong> <Badge>{FLAT_TYPE_LABEL[flat.type]}</Badge>{' '}
                        {flat.isPrimary && <Badge tone="accent">Primär</Badge>}
                        {flat.address && <p className="ui-sub">{flat.address}</p>}
                        {flat.notes && <p className="ui-sub">{flat.notes}</p>}
                      </div>
                      <span className="ernaehrung-planer-row">
                        <Btn
                          variant="secondary"
                          aria-label={`${flat.name} bearbeiten`}
                          onClick={() => setEditing(flat)}
                        >
                          Bearbeiten
                        </Btn>
                        <ActionBtn
                          variant="ghost"
                          aria-label={`${flat.name} löschen`}
                          busy={remove.pending}
                          onClick={() => void deleteFlat(flat)}
                        >
                          Löschen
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
