import { Card, EmptyState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { Flat, Person, ShoppingItem } from '../../shared/types'
import { useLanguage, useTexts } from '../language'
import { COMMON } from './common.texts'
import { LABELS } from './labels'
import { plannerPage, usePlanner } from './page'
import { LoadView } from './parts'
import { SHOPPING_TEXTS } from './shopping.texts'
import { useLoad } from './useLoad'
import { formatDate, isoWeekStart, todayKey } from './weekDates'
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
            <>
              <ShoppingGroups items={list.items} flats={flats} persons={persons} />
              <a href="kuehlschrank">{texts.toFridge}</a>
            </>
          )
        }
      </LoadView>
    </>
  )
}

function ShoppingGroups({ items, flats, persons }: { items: ShoppingItem[]; flats: Flat[]; persons: Person[] }) {
  const texts = useTexts(SHOPPING_TEXTS)
  const labels = useTexts(LABELS)
  const unassigned = items.filter((item) => !item.assignedTo).length
  const flatIds = [...new Set(items.map((item) => item.flatId))]
  return (
    <>
      {flatIds.map((flatId) => {
        const ofFlat = items.filter((item) => item.flatId === flatId)
        const ways = [...new Set(ofFlat.map((item) => item.acquisitionType))]
        return (
          <Card key={flatId} title={flats.find((flat) => flat.id === flatId)?.name ?? texts.unknownFlat}>
            {ways.map((way) => (
              <section key={way}>
                <h3 className="ui-section-title">{labels.acquisition[way]}</h3>
                <ShoppingRows items={ofFlat.filter((item) => item.acquisitionType === way)} persons={persons} />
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
    <ul className="ernaehrung-planer-list">
      {items.map((item, index) => (
        <li key={index} className="ernaehrung-planer-split">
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
