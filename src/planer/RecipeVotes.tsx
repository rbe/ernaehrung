import { Card } from '@rbe/orgme-ui'
import type { Person, Recipe, Vote } from '../../shared/types'
import { usePlanner } from './page'
import { SaveProblem } from './parts'
import { useSave } from './useSave'

type Props = { recipe: Recipe; persons: Person[]; onSaved: () => Promise<void> }

export function RecipeVotes({ recipe, persons, onSaved }: Props) {
  const api = usePlanner()
  const save = useSave()

  function vote(personId: string, choice: Vote['vote']) {
    void save.run(async () => {
      await api.voteRecipe(recipe.id, personId, choice)
      await onSaved()
    })
  }

  return (
    <Card title="Gemeinsame Entscheidung">
      {persons.length === 0 && (
        <p className="ui-empty">
          Noch keine Person angelegt. <a href="personen">Personen anlegen</a>
        </p>
      )}
      {persons.map((person) => (
        <div key={person.id} className="ernaehrung-planer-split" role="group" aria-label={`Abstimmung: ${person.name}`}>
          <span>{person.name}</span>
          <span className="ernaehrung-planer-row">
            {(
              [
                ['like', 'Gefällt mir', recipe.likes],
                ['skip', 'Ablehnen', recipe.skips],
              ] as const
            ).map(([choice, label, voters]) => {
              const on = voters.includes(person.id)
              return (
                <button
                  key={choice}
                  type="button"
                  className={`ui-btn ${on ? 'ui-btn--primary' : 'ui-btn--secondary'}`}
                  aria-label={`${person.name}: ${label}${on ? ' (ausgewählt)' : ''}`}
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
