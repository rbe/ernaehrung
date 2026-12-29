// The German text for a body that misses its schema. It names the field, never the value.

const TYPE_NAMES = {
  array: 'eine Liste',
  boolean: 'true oder false',
  integer: 'eine ganze Zahl',
  null: 'null',
  number: 'eine Zahl',
  object: 'ein Objekt',
  string: 'ein Text',
}

const PATTERN_TEXTS = {
  '\\S': 'darf nicht leer sein',
  '^\\d{4}-\\d{2}-\\d{2}$': 'muss ein Datum im Format JJJJ-MM-TT sein',
  '^#[0-9a-fA-F]{6}$': 'muss eine Farbe im Format #RRGGBB sein',
  '^(([01]\\d|2[0-3]):[0-5]\\d)?$': 'muss eine Uhrzeit im Format HH:MM sein',
}

const FIELD_TEXTS = {
  type: ({ type }) =>
    `muss ${String(type)
      .split(',')
      .map((name) => TYPE_NAMES[name] ?? name)
      .join(' oder ')} sein`,
  enum: ({ allowedValues }) => `muss einer dieser Werte sein: ${allowedValues.map(String).join(', ')}`,
  pattern: ({ pattern }) => PATTERN_TEXTS[pattern] ?? 'hat ein falsches Format',
  minLength: () => 'darf nicht leer sein',
  maxLength: ({ limit }) => `darf höchstens ${limit} Zeichen haben`,
  maxItems: ({ limit }) => `darf höchstens ${limit} Einträge haben`,
  minimum: ({ limit }) => `muss mindestens ${limit} sein`,
  maximum: ({ limit }) => `darf höchstens ${limit} sein`,
  minProperties: () => 'muss mindestens ein Feld enthalten',
}

// `/meals/0/ingredients` reads as `meals[0].ingredients`.
function fieldName(instancePath, property) {
  const parts = instancePath.split('/').filter(Boolean)
  if (property !== undefined) parts.push(property)
  return parts.reduce((name, part) => {
    if (/^\d+$/.test(part)) return `${name}[${part}]`
    return name ? `${name}.${part}` : part
  }, '')
}

export function problemText({ keyword, instancePath, params }) {
  if (keyword === 'required') return `${fieldName(instancePath, params.missingProperty)} fehlt`
  if (keyword === 'additionalProperties') {
    return `${fieldName(instancePath, params.additionalProperty.slice(0, 100))} ist ein unbekanntes Feld`
  }
  const text = FIELD_TEXTS[keyword]?.(params) ?? 'ist ungültig'
  return `${fieldName(instancePath) || 'Die Anfrage'} ${text}`
}
