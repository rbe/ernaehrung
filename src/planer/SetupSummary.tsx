import type { Flat, FoodProfile, Person } from '../../shared/types'
import { useTexts } from '../language'
import { SETUP_TEXTS } from './setup.texts'

type Props = { persons: Person[]; flats: Flat[]; profiles: FoodProfile[] }

export function SetupSummary({ persons, flats, profiles }: Props) {
  const texts = useTexts(SETUP_TEXTS)
  return (
    <ul>
      <li>{texts.personCount(persons.length)}</li>
      <li>{texts.flatCount(flats.length)}</li>
      {persons.map((person) => (
        <li key={person.id}>
          {person.name}: {profiles.find((profile) => profile.assignedTo.includes(person.id))?.name ?? texts.noProfile}
        </li>
      ))}
    </ul>
  )
}
