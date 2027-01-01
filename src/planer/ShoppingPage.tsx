import { Card, EmptyState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { Flat, Person, ShoppingItem } from '../../shared/types'
import { useLanguage, useTexts } from '../language'
import { COMMON } from './common.texts'
import { plannerPage, usePlanner } from './page'
import { LoadView } from './parts'
import { SHOPPING_TEXTS } from './shopping.texts'
import { useLoad } from './useLoad'
import { formatDate, isoWeekStart, todayKey } from './weekDates'
import { useReloadOnReturn } from './useReloadOnReturn'
import { WeekNav } from './WeekNav'

function Shopping() {
  const api = usePlanner()
  const texts = useTexts(SHOPPING_TEXTS)
  const common = useTexts(COMMON)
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
  useReloadOnReturn(load.reload)

  return (
    <>
      <PageHead title={texts.title} sub={texts.sub}>
        <WeekNav weekStart={weekStart} onChange={setWeekStart} />
      </PageHead>
      <LoadView load={load}>
        {({ list, flats, persons }) =>
          list.items.length === 0 ? (
            <>
              <EmptyState>{texts.empty}</EmptyState>
              <a href="woche">{common.toWeek}</a>
            </>
          ) : (
            <ShoppingGroups items={list.items} flats={flats} persons={persons} />
          )
        }
      </LoadView>
      <a href="kuehlschrank">{texts.toFridge}</a>
    </>
  )
}

function ShoppingGroups({ items, flats, persons }: { items: ShoppingItem[]; flats: Flat[]; persons: Person[] }) {
  const texts = useTexts(SHOPPING_TEXTS)
  const flatName = (id: string) => flats.find((flat) => flat.id === id)?.name ?? texts.unknownFlat
  const unassigned = items.filter((item) => !item.assignedTo).length
  const flatIds = [...new Set(items.map((item) => item.flatId))]
  return (
    <>
      {flatIds.map((flatId) => {
        const ofFlat = items.filter((item) => item.flatId === flatId)
        // undefined: to buy. Else the flat to bring it from.
        const sourceIds = [...new Set(ofFlat.map((item) => item.sourceFlatId))]
        return (
          <Card key={flatId} title={flatName(flatId)}>
            {sourceIds.map((sourceId) => (
              <section key={sourceId ?? ''}>
                <h3 className="ui-section-title">{sourceId ? texts.bringFrom(flatName(sourceId)) : texts.buyFresh}</h3>
                <ShoppingRows items={ofFlat.filter((item) => item.sourceFlatId === sourceId)} persons={persons} />
              </section>
            ))}
          </Card>
        )
      })}
      {unassigned > 0 && (
        <p className="ui-note">
          {texts.unassigned(unassigned)} {texts.checkPresence} <a href="woche">{texts.weekPlan}</a>.
        </p>
      )}
    </>
  )
}

function ShoppingRows({ items, persons }: { items: ShoppingItem[]; persons: Person[] }) {
  const language = useLanguage()
  const texts = useTexts(SHOPPING_TEXTS)
  const common = useTexts(COMMON)
  const personName = (id?: string) =>
    id ? (persons.find((person) => person.id === id)?.name ?? common.unknown) : texts.nobody
  return (
    <ul className="foodie-planer-list">
      {items.map((item, index) => (
        <li key={index} className="foodie-planer-split">
          <span>
            {item.quantity} {item.unit} <strong>{item.ingredient}</strong>
          </span>
          <span className="ui-sub">
            {texts.neededBy(formatDate(item.neededByDate, language))} · {personName(item.assignedTo)}
          </span>
        </li>
      ))}
    </ul>
  )
}

export const ShoppingPage = plannerPage(Shopping)
