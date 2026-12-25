import { Card, EmptyState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { Flat, Person, ShoppingItem } from '../../shared/types'
import { ACQUISITION_LABEL } from './labels'
import { plannerPage, usePlanner } from './page'
import { LoadView } from './parts'
import { useLoad } from './useLoad'
import { formatDate, isoWeekStart, todayKey } from './weekDates'
import { WeekNav } from './WeekNav'

function Shopping() {
  const api = usePlanner()
  const [weekStart, setWeekStart] = useState(() => isoWeekStart(todayKey()))
  const load = useLoad(
    useCallback(async () => {
      const [list, flats, persons] = await Promise.all([
        api.getShoppingList(weekStart),
        api.listFlats(),
        api.listPersons(),
      ])
      return { list, flats, persons }
    }, [api, weekStart]),
  )

  return (
    <>
      <PageHead title="Einkaufsliste" sub="Aus den geplanten Mahlzeiten der Woche.">
        <WeekNav weekStart={weekStart} onChange={setWeekStart} />
      </PageHead>
      <LoadView load={load}>
        {({ list, flats, persons }) =>
          list.items.length === 0 ? (
            <>
              <EmptyState>
                Keine Einkäufe in dieser Woche. Es zählen nur Zutaten von geplanten Mahlzeiten an Tagen, an denen jemand
                in der Wohnung ist.
              </EmptyState>
              <a href="woche">Zum Wochenplan</a>
            </>
          ) : (
            <ShoppingGroups items={list.items} flats={flats} persons={persons} />
          )
        }
      </LoadView>
    </>
  )
}

function ShoppingGroups({ items, flats, persons }: { items: ShoppingItem[]; flats: Flat[]; persons: Person[] }) {
  const unassigned = items.filter((item) => !item.assignedTo).length
  const flatIds = [...new Set(items.map((item) => item.flatId))]
  return (
    <>
      {flatIds.map((flatId) => {
        const ofFlat = items.filter((item) => item.flatId === flatId)
        const ways = [...new Set(ofFlat.map((item) => item.acquisitionType))]
        return (
          <Card key={flatId} title={flats.find((flat) => flat.id === flatId)?.name ?? 'Unbekannte Wohnung'}>
            {ways.map((way) => (
              <section key={way}>
                <h3>{ACQUISITION_LABEL[way]}</h3>
                <ShoppingRows items={ofFlat.filter((item) => item.acquisitionType === way)} persons={persons} />
              </section>
            ))}
          </Card>
        )
      })}
      {unassigned > 0 && (
        <p className="ui-note">
          {unassigned === 1
            ? '1 Eintrag konnte keiner Person zugewiesen werden.'
            : `${unassigned} Einträge konnten keiner Person zugewiesen werden.`}{' '}
          Prüfe die Anwesenheiten im <a href="woche">Wochenplan</a>.
        </p>
      )}
    </>
  )
}

function ShoppingRows({ items, persons }: { items: ShoppingItem[]; persons: Person[] }) {
  const personName = (id?: string) =>
    id ? (persons.find((person) => person.id === id)?.name ?? 'Unbekannt') : 'Niemand zugewiesen'
  return (
    <ul className="ernaehrung-planer-list">
      {items.map((item, index) => (
        <li key={index} className="ernaehrung-planer-split">
          <span>
            {item.quantity} {item.unit} <strong>{item.ingredient}</strong>
          </span>
          <span className="ui-sub">
            bis {formatDate(item.neededByDate)} · {personName(item.assignedTo)}
          </span>
        </li>
      ))}
    </ul>
  )
}

export const ShoppingPage = plannerPage(Shopping)
