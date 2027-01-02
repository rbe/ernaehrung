// The persons of the planner that the owner linked to one person of OrgMe
// (rule 13 of docs/adr/ADR-2026-12-25-qth.md, rules 19 and 21 of the contract).
import { PlannerError } from './errors.mjs'
import { findRecord, updateRecord } from './records.mjs'

/** The most characters of the id of a person of OrgMe. */
export const MAX_PERSON_ID = 200

const byTitle = (a, b) => a.title.localeCompare(b.title, 'de')

/** How OrgMe shows one person. It leads to the page with the persons. */
const shown = ({ id, name }) => ({ key: id, title: name, text: 'Person im Essensplaner', href: 'personen' })

/** The persons with this link, ordered by name. */
export function linkedPersons(persons, orgmePerson) {
  return persons
    .filter((person) => person.orgmePerson === orgmePerson)
    .map(shown)
    .sort(byTitle)
}

/** Every link to a person of OrgMe, ordered by name. */
export function personLinks(persons) {
  return persons
    .filter((person) => person.orgmePerson)
    .map((person) => ({ ...shown(person), person: person.orgmePerson }))
    .sort(byTitle)
}

/** Moves the link of the person `key` from `person` to `to`, or removes it without `to`. */
export function changePersonLink(files, { key, person, to = null }) {
  if (findRecord(files.readList('persons'), 'persons', key).orgmePerson !== person) {
    throw new PlannerError(409, 'Diese Verknüpfung hat sich inzwischen geändert. Lade die Seite neu.')
  }
  updateRecord(files, 'persons', key, { orgmePerson: to })
}
