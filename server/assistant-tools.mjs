import { spec } from '../shared/validate.mjs'

// The tools of the diary and the planner for the assistant and /mcp of OrgMe (rule 17 of ADR-0001 of
// rbe/orgme-contract, docs/adr/ADR-2026-12-29-fvt.md). The input of a tool is what shared/openapi.json says
// about its route. No tool asks the AI or reaches a host outside the machine, so none is external.

const DIARY = '/api/tagebuch'
const PLANNER = '/api/planer'

/** Each tool: name, kind, operation, and what it does and answers. */
const TOOLS = [
  [
    'list_meals',
    'read',
    `GET ${DIARY}/mahlzeiten`,
    'Lists the meals of the food and symptom diary (Verträglichkeitstagebuch), newest first. Every filter narrows the list. ' +
      'sym holds the ratings of the symptoms from 0 (none) to 3 (strong); an entry without sym is not rated. ' +
      'Empty fields are left out. When weiter is not null, there are more: ask again with it as offset.',
  ],
  [
    'list_days',
    'read',
    `GET ${DIARY}/tage`,
    'Lists the day reviews of the diary, newest first: stool (stuhl is the Bristol type 1 to 7, anzahl how often), sleep, ' +
      'stress from 0 to 3, exercise, medication, and a note. Empty fields are left out. When weiter is not null, there are more.',
  ],
  [
    'analyse',
    'read',
    `GET ${DIARY}/auswertung`,
    'Compares the rated meals with and without each feature (an ingredient, the place, the time, and so on): the mean of the ' +
      'strongest stomach symptom (magen) and bowel symptom (darm), 0 to 3. auffaellig marks a feature with at least ' +
      'mindestMahlzeiten meals whose mean is higher by mindestUnterschied. It is the analysis of the page Auswertung. ' +
      'Use it instead of your own counting. It shows a pattern and no cause, and it is no medical finding: say so.',
  ],
  [
    'add_meal',
    'write',
    `POST ${DIARY}/mahlzeiten`,
    'Adds a meal to the diary. Fill only what the user said, and never guess a symptom rating. Set the markers that the named ' +
      'food clearly holds. Answers the stored meal with its id.',
  ],
  [
    'change_meal',
    'write',
    `PUT ${DIARY}/mahlzeiten/{id}`,
    'Changes the given fields of one meal of the diary, such as symptoms that came later. Every other field stays. A list ' +
      'replaces the stored list. Take the id from list_meals.',
  ],
  [
    'delete_meal',
    'delete',
    `DELETE ${DIARY}/mahlzeiten/{id}`,
    'Deletes one meal of the diary. Take the id from list_meals.',
  ],
  [
    'set_day',
    'write',
    `PUT ${DIARY}/tage/{datum}`,
    'Changes the given fields of the review of a day, and creates the review when the day has none. Every other field stays.',
  ],
  ['list_persons', 'read', `GET ${PLANNER}/persons`, 'Lists the persons of the food planner with their ids.'],
  [
    'list_flats',
    'read',
    `GET ${PLANNER}/flats`,
    'Lists the flats of the food planner with their ids and what is in the fridge of each.',
  ],
  ['list_trips', 'read', `GET ${PLANNER}/trips`, 'Lists the trips of the food planner.'],
  [
    'list_profiles',
    'read',
    `GET ${PLANNER}/profiles`,
    'Lists the food profiles: what the persons in assignedTo do not eat and what they prefer.',
  ],
  [
    'search_recipes',
    'read',
    `GET ${PLANNER}/recipe-search`,
    'Finds recipes of the library by a word of the title, a tag, or an ingredient. Answers at most 40 in short form; total ' +
      'says how many there are. incompatibleProfileIds names the food profiles that the recipe does not fit.',
  ],
  ['read_recipe', 'read', `GET ${PLANNER}/recipes/{id}`, 'Reads one recipe with its ingredients and steps.'],
  [
    'show_week',
    'read',
    `GET ${PLANNER}/week`,
    'Says who is at which flat in the week (Monday to Sunday) of a day, and which trips are in it.',
  ],
  [
    'show_day',
    'read',
    `GET ${PLANNER}/day`,
    'Shows one flat on one day: who is there, what these persons do not eat, and the planned meals. ' +
      'ownWords holds the food groups that the user gave to ingredient names.',
  ],
  [
    'shopping_list',
    'read',
    `GET ${PLANNER}/shopping`,
    'Computes the shopping list of the week of a day from the planned meals. It leaves out a day when nobody is at the flat, and it subtracts what the fridges hold.',
  ],
  ['add_recipe', 'write', `POST ${PLANNER}/recipes`, 'Adds a recipe to the library. Answers it with its id.'],
  [
    'change_recipe',
    'write',
    `PUT ${PLANNER}/recipes/{id}`,
    'Changes the given fields of a recipe. Every other field stays. A list replaces the stored list, so read the recipe first.',
  ],
  ['delete_recipe', 'delete', `DELETE ${PLANNER}/recipes/{id}`, 'Deletes a recipe from the library.'],
  [
    'set_presence',
    'write',
    `PUT ${PLANNER}/presence/{date}/{personId}`,
    'Says at which flat a person is on a day. It replaces the whole presence of that person on ' +
      'that day: send travelOriginFlatId and tripId again when show_week gives them.',
  ],
  [
    'remove_presence',
    'delete',
    `DELETE ${PLANNER}/presence/{date}/{personId}`,
    'Removes the presence of a person on a day.',
  ],
  [
    'plan_meal',
    'write',
    `POST ${PLANNER}/mealplans/{date}/{flatId}/meals`,
    'Plans a recipe of the library as a meal of a flat on a day. The other meals of that day stay.',
  ],
  [
    'replace_day_meals',
    'write',
    `PUT ${PLANNER}/mealplans/{date}/{flatId}`,
    'Replaces all planned meals of a flat on a day, to change or remove one. Read them with show_day first, and send each ' +
      'meal that stays without a change.',
  ],
  [
    'change_flat',
    'write',
    `PUT ${PLANNER}/flats/{id}`,
    'Changes the given fields of a flat. Every other field stays. A list replaces the stored list, ' +
      'so read the flat first, and do not change a list that you got cut. ' +
      'For the fridge use set_fridge_item and delete_fridge_item.',
    // A whole fridge from the assistant would undo what a page entered meanwhile.
    ['fridgeContents'],
  ],
  [
    'set_fridge_item',
    'write',
    `PUT ${PLANNER}/flats/{id}/fridge/{ingredient}`,
    'Puts one ingredient into the fridge of a flat, or replaces its amount and its best-before date. The other ingredients stay.',
  ],
  [
    'delete_fridge_item',
    'delete',
    `DELETE ${PLANNER}/flats/{id}/fridge/{ingredient}`,
    'Takes one ingredient out of the fridge of a flat. The other ingredients stay.',
  ],
]

const SCHEMAS = '#/components/schemas/'

/** The schema with each `$ref` replaced, because a model gets it without the rest of the contract. */
function resolved(schema) {
  if (Array.isArray(schema)) return schema.map(resolved)
  if (schema === null || typeof schema !== 'object') return schema
  if (schema.$ref) return resolved(spec.components.schemas[schema.$ref.slice(SCHEMAS.length)])
  return Object.fromEntries(Object.entries(schema).map(([key, value]) => [key, resolved(value)]))
}

function parameterSchema({ schema, description }) {
  return { ...resolved(schema), ...(description && { description }) }
}

/** The arguments of an operation: its parameters and the fields of its body. */
function inputOf({ parameters = [], requestBody }) {
  const body = requestBody ? resolved(requestBody.content['application/json'].schema) : {}
  return {
    type: 'object',
    properties: {
      ...Object.fromEntries(parameters.map((parameter) => [parameter.name, parameterSchema(parameter)])),
      ...body.properties,
    },
    required: [...parameters.filter((p) => p.required).map((p) => p.name), ...(body.required ?? [])],
  }
}

/** `hidden` names the fields of the body that the tool does not offer. */
function toolOf([name, kind, operation, description, hidden = []]) {
  const [method, path] = operation.split(' ')
  const input = inputOf(spec.paths[path][method.toLowerCase()])
  for (const field of hidden) delete input.properties[field]
  return { name, description, input, method, path, kind, external: false }
}

/** The list of `GET /tools`. */
export const assistantTools = TOOLS.map(toolOf)
