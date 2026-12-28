import { useCallback } from 'react'
import type { Recipe, RecipeIngredient } from '../../shared/types'
import { AiButton } from './AiButton'
import { usePlanner } from './page'
import { useAiQuestion } from './useAiQuestion'
import { useLoad } from './useLoad'

type Props = { recipe: Recipe; onAdapted: (ingredients: RecipeIngredient[]) => void }

/**
 * Asks the AI for ingredients without what the profiles of the recipe exclude. Stores nothing. Without an AI
 * there is no button: the page for suggestions says how to set one up.
 */
export function AdaptRecipe({ recipe, onAdapted }: Props) {
  const api = usePlanner()
  const { data: ai, reload } = useLoad(useCallback(() => api.getAiState(), [api]))
  const question = useAiQuestion(reload)
  if (ai?.state !== 'ready') return null
  const request = { recipeId: recipe.id, aiHost: ai.host ?? '' }
  return (
    <AiButton
      ai={ai}
      label="Für Profile anpassen"
      runningLabel="Anpassung läuft …"
      variant="secondary"
      question={question}
      onAsk={() => void question.run((signal) => api.adaptRecipe(request, signal), onAdapted)}
    />
  )
}
