import { monthChanges } from './months.mjs'
import { findRecord } from './records.mjs'

// A deleted flat or trip leaves no reference behind. The usage history of a recipe stays: it is history.
// Every file is read before the first write, and the record itself goes last, so the owner can delete it again.

function withoutReferences(row, flatId, tripIds) {
  const copy = { ...row }
  if (copy.travelOriginFlatId === flatId) delete copy.travelOriginFlatId
  if (tripIds.has(copy.tripId)) delete copy.tripId
  return copy
}

export function deleteTrip(files, tripId) {
  const trips = files.readList('trips')
  findRecord(trips, 'trips', tripId)
  const gone = new Set([tripId])
  const changes = monthChanges(files, 'presence', (rows) => rows.map((row) => withoutReferences(row, undefined, gone)))
  for (const change of changes) change()
  files.writeList(
    'trips',
    trips.filter((trip) => trip.id !== tripId),
  )
}

export function deleteFlat(files, flatId) {
  const flats = files.readList('flats')
  findRecord(flats, 'flats', flatId)
  const trips = files.readList('trips')
  const gone = new Set(trips.filter((trip) => trip.flatId === flatId).map((trip) => trip.id))
  const changes = [
    ...monthChanges(files, 'presence', (rows) =>
      rows.filter((row) => row.flatId !== flatId).map((row) => withoutReferences(row, flatId, gone)),
    ),
    ...monthChanges(files, 'mealplan', (plans) => plans.filter((plan) => plan.flatId !== flatId)),
  ]
  for (const change of changes) change()
  if (gone.size > 0) {
    files.writeList(
      'trips',
      trips.filter((trip) => !gone.has(trip.id)),
    )
  }
  files.writeList(
    'flats',
    flats.filter((flat) => flat.id !== flatId),
  )
}
