import { Card } from '@rbe/orgme-ui'
import type { Person, Recipe, Vote } from '../../shared/types'
import { useTexts } from '../language'
import { usePlanner } from './page'
import { SaveProblem } from './parts'
import { RECIPE_TEXTS } from './recipes.texts'
import { useSave } from './useSave'

type Props = { recipe: Recipe; persons: Person[]; onSaved: () => Promise<void> }

export function RecipeVotes({ recipe, persons, onSaved }: Props) {
  const api = usePlanner()
  const save = useSave()
  const texts = useTexts(RECIPE_TEXTS)

  function vote(personId: string, choice: Vote['vote']) {
    void save.run(async () => {
      await api.voteRecipe(recipe.id, personId, choice)
      await onSaved()
    })
  }

  return (
    <Card title={texts.decision}>
      {persons.length === 0 && (
        <p className="ui-empty">
          {texts.noPerson} <a href="personen">{texts.addPersons}</a>
        </p>
      )}
      {persons.map((person) => (
        <div key={person.id} className="ernaehrung-planer-split" role="group" aria-label={texts.vote(person.name)}>
          <span>{person.name}</span>
          <span className="ui-chips">
            {(
              [
                ['like', texts.like, recipe.likes],
                ['skip', texts.skip, recipe.skips],
              ] as const
            ).map(([choice, label, voters]) => {
              const on = voters.includes(person.id)
              return (
                <button
                  key={choice}
                  type="button"
                  className="ui-chip"
                  aria-label={texts.choice(person.name, label, on)}
                  aria-pressed={on}
                  aria-disabled={save.pending || undefined}
                  aria-busy={save.pending || undefined}
                  // A second press takes the vote back.
                  onClick={() => vote(person.id, on ? null : choice)}
                >
                  {label}
                  {on && ' ✓'}
                </button>
              )
            })}
          </span>
        </div>
      ))}
      <SaveProblem save={save} />
    </Card>
  )
}
