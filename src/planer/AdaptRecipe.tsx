import type { SubsystemPageProps } from '@rbe/orgme-contract'
import type { Recipe, RecipeIngredient } from '../../shared/types'
import { AiButton } from './AiButton'
import { usePlanner } from './page'
import { adaptPrompt, parseAdaptedIngredients } from './recipeAi'
import { useAiQuestion } from './useAiQuestion'

type Props = {
  recipe: Recipe
  askAi: NonNullable<SubsystemPageProps['askAi']>
  onAdapted: (ingredients: RecipeIngredient[]) => void
}

/** Asks the AI for ingredients without what the profiles of the recipe exclude. Stores nothing. */
export function AdaptRecipe({ recipe, askAi, onAdapted }: Props) {
  const api = usePlanner()
  const question = useAiQuestion()

  async function ask(signal: AbortSignal) {
    const profiles = await api.listProfiles()
    signal.throwIfAborted()
    const conflicting = profiles.filter((profile) => recipe.incompatibleProfileIds.includes(profile.id))
    const excluded = [...new Set(conflicting.flatMap((profile) => profile.excludedIngredients))]
    const prompt = adaptPrompt({ title: recipe.title, ingredients: recipe.ingredients, excluded })
    return parseAdaptedIngredients(await askAi({ prompt, signal }))
  }

  return (
    <AiButton
      label="Für Profile anpassen"
      runningLabel="Anpassung läuft …"
      variant="secondary"
      question={question}
      onAsk={() => void question.run(ask, onAdapted)}
    />
  )
}
