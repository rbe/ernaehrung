import { Card } from '@rbe/orgme-ui'
import type { Flat, Person } from '../../shared/types'
import { useTexts } from '../language'
import { WEEK_TEXTS } from './week.texts'

/** True when the planner has somebody to plan for and a place to plan at. */
export function isSetUp(persons: Person[], flats: Flat[]): boolean {
  return persons.length > 0 && flats.length > 0
}

/** Says what is missing before anybody can plan. */
export function SetUpFirst({ persons }: { persons: Person[] }) {
  const texts = useTexts(WEEK_TEXTS)
  const noPersons = persons.length === 0
  return (
    <Card>
      <p>{noPersons ? texts.noPersons : texts.noFlats}</p>
      <div className="foodie-planer-row">
        <a className="ui-btn ui-btn--primary" href={noPersons ? 'personen' : 'wohnungen'}>
          {noPersons ? texts.addPersons : texts.manageFlats}
        </a>
        <a className="ui-btn ui-btn--secondary" href="einrichtung">
          {texts.startSetup}
        </a>
      </div>
    </Card>
  )
}
