import { PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { AiState, DayDetail, MealType, RecipeInput } from '../../shared/types'
import { AiButton } from './AiButton'
import { dayParams, readDayQuery, type DayQuery } from './dayQuery'
import { useLanguage, useTexts } from '../language'
import { COMMON } from './common.texts'
import { LABELS, MEAL_TYPES } from './labels'
import { NoAi } from './NoAi'
import { plannerPage, usePlanner } from './page'
import { BackLink, Field, LoadView, NoDay } from './parts'
import { SUGGEST_TEXTS } from './suggest.texts'
import { SuggestionCard } from './SuggestionCard'
import { useAiQuestion } from './useAiQuestion'
import { useLoad } from './useLoad'
import { formatDate } from './weekDates'

/** The most suggestions that one question asks for. */
const MAX_SUGGESTIONS = 5
const COUNTS = Array.from({ length: MAX_SUGGESTIONS }, (_, index) => index + 1)

function Suggest() {
  const common = useTexts(COMMON)
  const [query] = useState(() => readDayQuery())
  if (!query.date || !query.flatId) return <NoDay text={common.noDayChosen} />
  return <SuggestForDay query={query} />
}

function SuggestForDay({ query }: { query: DayQuery }) {
  const api = usePlanner()
  const { date, flatId } = query
  const language = useLanguage()
  const texts = useTexts(SUGGEST_TEXTS)
  const load = useLoad(
    useCallback(async () => {
      const [day, ai] = await Promise.all([api.getDay(date, flatId), api.getAiState()])
      return { day, ai }
    }, [api, date, flatId]),
  )
  return (
    <>
      <BackLink href={`tag?${dayParams({ date, flatId })}`}>{texts.day}</BackLink>
      <PageHead
        title={texts.title}
        sub={[formatDate(date, language), load.data?.day.flatName].filter(Boolean).join(' · ')}
      />
      <LoadView load={load}>
        {({ day, ai }) => {
          if (ai.state !== 'ready') return <NoAi state={ai.state} onRetry={load.reload} />
          if (day.presentPersonIds.length === 0) return <NoDay text={texts.nobody} />
          return <Suggestions day={day} ai={ai} reloadAi={load.reload} mealType={query.mealType ?? 'dinner'} />
        }}
      </LoadView>
    </>
  )
}

type Props = { day: DayDetail; ai: AiState; reloadAi: () => Promise<void>; mealType: MealType }

type Answer = { turn: number; mealType: MealType; recipes: RecipeInput[] }

function Suggestions({ day, ai, reloadAi, mealType: initial }: Props) {
  const api = usePlanner()
  const question = useAiQuestion(reloadAi)
  const texts = useTexts(SUGGEST_TEXTS)
  const labels = useTexts(LABELS)
  const [mealType, setMealType] = useState(initial)
  const [count, setCount] = useState(3)
  const [answer, setAnswer] = useState<Answer>({ turn: 0, mealType: initial, recipes: [] })

  function ask() {
    const request = { date: day.date, flatId: day.flatId, mealType, count, aiHost: ai.host ?? '' }
    void question.run(
      (signal) => api.suggestRecipes(request, signal),
      (recipes) => setAnswer((before) => ({ turn: before.turn + 1, mealType, recipes })),
    )
  }

  return (
    <>
      <div className="ernaehrung-planer-filters">
        <Field label={texts.meal}>
          <select value={mealType} onChange={(event) => setMealType(event.target.value as MealType)}>
            {MEAL_TYPES.map((type) => (
              <option key={type} value={type}>
                {labels.mealType[type]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={texts.count}>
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
        <AiButton ai={ai} label={texts.ask} runningLabel={texts.asking} question={question} onAsk={ask} />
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
