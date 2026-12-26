import type { Flat, FoodProfile, Person } from '../../shared/types'

type Props = { persons: Person[]; flats: Flat[]; profiles: FoodProfile[] }

export function SetupSummary({ persons, flats, profiles }: Props) {
  return (
    <ul>
      <li>{persons.length === 1 ? '1 Person angelegt' : `${persons.length} Personen angelegt`}</li>
      <li>{flats.length === 1 ? '1 Wohnung angelegt' : `${flats.length} Wohnungen angelegt`}</li>
      {persons.map((person) => (
        <li key={person.id}>
          {person.name}: {profiles.find((profile) => profile.assignedTo.includes(person.id))?.name ?? 'kein Profil'}
        </li>
      ))}
    </ul>
  )
}
