import { monthChanges } from './months.mjs'
import { findRecord } from './records.mjs'

// Rule 3: a deleted person leaves the presence, each meal, profile, trip, flat, and vote.

const REFERENCES = {
  profiles: ['assignedTo'],
  trips: ['persons'],
  flats: ['defaultOccupants'],
  recipes: ['likes', 'skips'],
}

// Returns the write that takes the person out of one list, or null when the list does not name it.
function listChange(files, list, fields, personId) {
  const records = files.readList(list)
  if (!records.some((record) => fields.some((field) => record[field].includes(personId)))) return null
  const cleaned = records.map((record) => {
    const copy = { ...record }
    for (const field of fields) copy[field] = record[field].filter((id) => id !== personId)
    return copy
  })
  return () => files.writeList(list, cleaned)
}

function withoutPlanner(meal, personId) {
  if (meal.plannedBy !== personId) return meal
  const rest = { ...meal }
  delete rest.plannedBy
  return rest
}

export function deletePerson(files, personId) {
  const persons = files.readList('persons')
  findRecord(persons, 'persons', personId)
  // Every file is read before the first write, so a broken file leaves all of them as they are.
  const changes = [
    ...monthChanges(files, 'presence', (rows) => rows.filter((row) => row.personId !== personId)),
    ...monthChanges(files, 'mealplan', (plans) =>
      plans.map((plan) => ({ ...plan, meals: plan.meals.map((meal) => withoutPlanner(meal, personId)) })),
    ),
    ...Object.entries(REFERENCES).map(([list, fields]) => listChange(files, list, fields, personId)),
  ]
  for (const change of changes) change?.()
  // The person goes last: after a failure the owner can delete it again.
  files.writeList(
    'persons',
    persons.filter((p) => p.id !== personId),
  )
}
