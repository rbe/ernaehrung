import { Card } from '@rbe/orgme-ui'
import type { Recipe } from '../../shared/types'

/** Only a web address becomes a link: a stored address can hold anything, such as a script. */
function webAddress(address: string | undefined): string | undefined {
  return address && /^https?:\/\//i.test(address) ? address : undefined
}

export function RecipeView({ recipe }: { recipe: Recipe }) {
  const link = webAddress(recipe.sourceUrl)
  return (
    <Card title="Zutaten">
      {recipe.ingredients.length === 0 && <p className="ui-empty">Keine Zutaten.</p>}
      <ul>
        {recipe.ingredients.map((ingredient, index) => (
          <li key={index}>
            {ingredient.quantity} {ingredient.unit} {ingredient.name}
          </li>
        ))}
      </ul>
      {recipe.steps.length > 0 && (
        <ol>
          {recipe.steps.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
      )}
      {link ? (
        <p>
          <a href={link} target="_blank" rel="noreferrer">
            Zur Quelle
          </a>
        </p>
      ) : (
        recipe.sourceUrl && <p className="ui-sub">Quelle: {recipe.sourceUrl}</p>
      )}
    </Card>
  )
}
