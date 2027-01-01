import type { Language } from '../language'

const de = {
  title: 'Personen',
  sub: 'Wer mitisst und mitplant.',
  none: 'Noch keine Person angelegt. Lege unten die erste an.',
  confirmDelete: (name: string) =>
    `„${name}“ löschen? Auch die Anwesenheiten, Abstimmungen und Zuordnungen dieser Person werden gelöscht.`,
  addCard: 'Person anlegen',
  editPerson: 'Person bearbeiten',
  name: 'Name',
  colour: 'Farbe',
  newPerson: 'Neue Person',
  colourForNew: 'Farbe für die neue Person',
  add: 'Person hinzufügen',
  fromShell: 'Vorschläge aus OrgMe',
  noMore: 'OrgMe kennt keine weiteren Personen.',
  search: 'Person in OrgMe suchen',
  take: (name: string) => `${name} übernehmen`,
  noneFound: 'Keine Person mit diesem Namen.',
  more: (count: number) => `${count} weitere. Suche nach dem Namen.`,
  shellFailed: 'Die Personen aus OrgMe wurden nicht geladen.',
  linkedTo: 'In OrgMe verknüpft:',
  linkedDeleted: 'Die verknüpfte Person ist in OrgMe gelöscht.',
  sameName: 'Gleicher Name in OrgMe:',
  link: (name: string, shellName: string) => `${name} mit ${shellName} in OrgMe verknüpfen`,
  linkShort: 'Verknüpfen',
  unlink: (name: string) => `Verknüpfung von ${name} mit OrgMe entfernen`,
  unlinkShort: 'Verknüpfung entfernen',
  orgmePerson: 'Person in OrgMe',
  nobody: 'Keine',
  deletedOption: 'In OrgMe gelöscht',
}

type PersonTexts = typeof de

const en: PersonTexts = {
  title: 'People',
  sub: 'Who eats and plans with you.',
  none: 'No people yet. Add the first one below.',
  confirmDelete: (name) =>
    `Delete “${name}”? This also deletes where this person is, their votes, and their assignments.`,
  addCard: 'Add a person',
  editPerson: 'Edit person',
  name: 'Name',
  colour: 'Colour',
  newPerson: 'New person',
  colourForNew: 'Colour for the new person',
  add: 'Add person',
  fromShell: 'Suggestions from OrgMe',
  noMore: 'OrgMe knows no other people.',
  search: 'Search for a person in OrgMe',
  take: (name) => `Add ${name}`,
  noneFound: 'No person with this name.',
  more: (count) => `${count} more. Search by name.`,
  shellFailed: 'The people of OrgMe did not load.',
  linkedTo: 'Linked in OrgMe:',
  linkedDeleted: 'The linked person is deleted in OrgMe.',
  sameName: 'Same name in OrgMe:',
  link: (name, shellName) => `Link ${name} to ${shellName} in OrgMe`,
  linkShort: 'Link',
  unlink: (name) => `Remove the link of ${name} to OrgMe`,
  unlinkShort: 'Remove the link',
  orgmePerson: 'Person in OrgMe',
  nobody: 'Nobody',
  deletedOption: 'Deleted in OrgMe',
}

export const PERSON_TEXTS: Record<Language, PersonTexts> = { de, en }
