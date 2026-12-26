import type { SubsystemPageProps } from '@rbe/orgme-contract'
import { PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { DayDetail, MealType, RecipeInput } from '../../shared/types'
import { AiButton } from './AiButton'
import { dayParams, readDayQuery, type DayQuery } from './dayQuery'
import { MEAL_TYPE_LABEL, MEAL_TYPES } from './labels'
import { plannerPage, usePlanner, useShell } from './page'
import { BackLink, Field, LoadView, NoDay } from './parts'
import { MAX_SUGGESTIONS, parseSuggestedRecipes, suggestPrompt } from './recipeAi'
import { SuggestionCard } from './SuggestionCard'
import { useAiQuestion } from './useAiQuestion'
import { useLoad } from './useLoad'
import { formatDate } from './weekDates'

const COUNTS = Array.from({ length: MAX_SUGGESTIONS }, (_, index) => index + 1)

function Suggest() {
  const [query] = useState(() => readDayQuery())
  if (!query.date || !query.flatId) return <NoDay text="Kein Tag gewählt." />
  return <SuggestForDay query={query} />
}

function SuggestForDay({ query }: { query: DayQuery }) {
  const api = usePlanner()
  const { askAi } = useShell()
  const { date, flatId } = query
  const load = useLoad(useCallback(() => api.getDay(date, flatId), [api, date, flatId]))
  return (
    <>
      <BackLink href={`tag?${dayParams({ date, flatId })}`}>Tag</BackLink>
      <PageHead title="Rezept finden" sub={[formatDate(date), load.data?.flatName].filter(Boolean).join(' · ')} />
      {!askAi ? (
        <p>Vorschläge gibt es nur, wenn der Planer in OrgMe läuft und dort eine KI eingestellt ist.</p>
      ) : (
        <LoadView load={load}>
          {(day) =>
            day.presentPersonIds.length === 0 ? (
              <NoDay text="Keine Anwesenheit für diesen Tag und diese Wohnung. Vorschläge brauchen mindestens eine anwesende Person." />
            ) : (
              <Suggestions day={day} mealType={query.mealType ?? 'dinner'} askAi={askAi} />
            )
          }
        </LoadView>
      )}
    </>
  )
}

type Props = { day: DayDetail; mealType: MealType; askAi: NonNullable<SubsystemPageProps['askAi']> }

type Answer = { turn: number; mealType: MealType; recipes: RecipeInput[] }

function Suggestions({ day, mealType: initial, askAi }: Props) {
  const question = useAiQuestion()
  const [mealType, setMealType] = useState(initial)
  const [count, setCount] = useState(3)
  const [answer, setAnswer] = useState<Answer>({ turn: 0, mealType: initial, recipes: [] })

  function ask() {
    const prompt = suggestPrompt({ mealType, count, mergedProfile: day.mergedProfile })
    void question.run(
      async (signal) => parseSuggestedRecipes(await askAi({ prompt, signal })).slice(0, count),
      (recipes) => setAnswer((before) => ({ turn: before.turn + 1, mealType, recipes })),
    )
  }

  return (
    <>
      <div className="ernaehrung-planer-filters">
        <Field label="Mahlzeit">
          <select value={mealType} onChange={(event) => setMealType(event.target.value as MealType)}>
            {MEAL_TYPES.map((type) => (
              <option key={type} value={type}>
                {MEAL_TYPE_LABEL[type]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Anzahl">
          <select value={count} onChange={(event) => setCount(Number(event.target.value))}>
            {COUNTS.map((each) => (
              <option key={each} value={each}>
                {each}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="ernaehrung-planer-row">
        <AiButton label="Vorschläge holen" runningLabel="Suche läuft …" question={question} onAsk={ask} />
      </div>
      {answer.recipes.map((recipe, index) => (
        // A new answer gives new cards, so that no card keeps the saved state of another recipe.
        <SuggestionCard
          key={`${answer.turn}-${index}`}
          suggestion={recipe}
          day={dayParams({ date: day.date, flatId: day.flatId, mealType: answer.mealType })}
        />
      ))}
    </>
  )
}

export const SuggestPage = plannerPage(Suggest)
