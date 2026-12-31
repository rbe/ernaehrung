import { useCallback } from 'react'
import type { Recipe, RecipeIngredient } from '../../shared/types'
import { useTexts } from '../language'
import { AiButton } from './AiButton'
import { usePlanner } from './page'
import { RECIPE_TEXTS } from './recipes.texts'
import { useAiQuestion } from './useAiQuestion'
import { useLoad } from './useLoad'

type Props = { recipe: Recipe; onAdapted: (ingredients: RecipeIngredient[]) => void }

/**
 * Asks the AI for ingredients without what the profiles of the recipe exclude. Stores nothing. Without an AI
 * there is no button: the page for suggestions says how to set one up.
 */
export function AdaptRecipe({ recipe, onAdapted }: Props) {
  const api = usePlanner()
  const texts = useTexts(RECIPE_TEXTS)
  const { data: ai, reload } = useLoad(useCallback(() => api.getAiState(), [api]))
  const question = useAiQuestion(reload)
  if (ai?.state !== 'ready') return null
  const request = { recipeId: recipe.id, aiHost: ai.host ?? '' }
  return (
    <AiButton
      ai={ai}
      label={texts.adapt}
      runningLabel={texts.adapting}
      variant="secondary"
      question={question}
      onAsk={() => void question.run((signal) => api.adaptRecipe(request, signal), onAdapted)}
    />
  )
}
