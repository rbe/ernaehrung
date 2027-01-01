// The persons of the planner that the owner linked to one person of OrgMe
// (rule 13 of docs/adr/ADR-2026-12-25-qth.md, rule 19 of the contract).

/** The most characters of the id of a person of OrgMe. */
export const MAX_PERSON_ID = 200

/** The linked persons, ordered by name. Each leads to the page with the persons. */
export function linkedPersons(persons, orgmePerson) {
  return persons
    .filter((person) => person.orgmePerson === orgmePerson)
    .map(({ name }) => ({ title: name, text: 'Person im Essensplaner', href: 'personen' }))
    .sort((a, b) => a.title.localeCompare(b.title, 'de'))
}
