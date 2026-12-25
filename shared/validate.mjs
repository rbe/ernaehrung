import Ajv from 'ajv/dist/2020.js'
import spec from './openapi.json' with { type: 'json' }

const SCHEMA_BASE = 'https://ernaehrung.local/schemas/'

const ajv = new Ajv({ allErrors: true, strict: false, validateSchema: false })

for (const [name, schema] of Object.entries(spec.components.schemas)) {
  const copy = JSON.parse(JSON.stringify(schema).replaceAll('#/components/schemas/', SCHEMA_BASE))
  copy.$id = `${SCHEMA_BASE}${name}`
  ajv.addSchema(copy)
}

export class ContractError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ContractError'
  }
}

/** Returns the ajv errors of `data` against a component schema, or null when it fits. */
export function schemaErrors(name, data) {
  const validate = ajv.getSchema(`${SCHEMA_BASE}${name}`)
  if (!validate) throw new ContractError(`unknown schema ${name}`)
  return validate(data) ? null : validate.errors
}

export function schemaProblems(name, data) {
  const validate = ajv.getSchema(`${SCHEMA_BASE}${name}`)
  if (!validate) return `unknown schema ${name}`
  if (validate(data)) return null
  const detail = (validate.errors || []).map((error) => `${error.instancePath || '/'} ${error.message}`).join('; ')
  return `${name} does not match the OpenAPI schema: ${detail}`
}

function componentName(schema) {
  const ref = schema && schema.$ref
  const prefix = '#/components/schemas/'
  if (typeof ref !== 'string' || !ref.startsWith(prefix)) {
    throw new ContractError('OpenAPI response schema must be a component')
  }
  return ref.slice(prefix.length)
}

function operation(method, pathTemplate = '/api/tagebuch') {
  return spec.paths[pathTemplate]?.[String(method || '').toLowerCase()]
}

function jsonSchema(part) {
  return part?.content?.['application/json']?.schema
}

/** Returns the component name of the request body of a route, or null when the route takes no body. */
export function requestSchemaName(method, pathTemplate) {
  const schema = jsonSchema(operation(method, pathTemplate)?.requestBody)
  return schema ? componentName(schema) : null
}

/** Returns the ajv errors of an answer of a route, or null. An error status without a schema is an ErrorBody. */
export function responseErrors(method, pathTemplate, status, body) {
  const schema = jsonSchema(operation(method, pathTemplate)?.responses?.[String(status)])
  if (schema) return schemaErrors(componentName(schema), body)
  if (status >= 400) return schemaErrors('ErrorBody', body)
  throw new ContractError(`no ${status} response for ${method} ${pathTemplate}`)
}

export function requestProblems(method, body) {
  const op = operation(method)
  const schema = op?.requestBody?.content?.['application/json']?.schema
  if (!schema) return `no request body for ${method} /api/tagebuch`
  return schemaProblems(componentName(schema), body)
}

export function responseProblems(method, status, body) {
  const op = operation(method)
  const response = op?.responses?.[String(status)]
  const schema = response?.content?.['application/json']?.schema
  if (!schema) {
    if (status === 405 || status === 500) return schemaProblems('ErrorBody', body)
    return `no ${status} response for ${method} /api/tagebuch`
  }
  return schemaProblems(componentName(schema), body)
}

export function validateRequest(method, body) {
  const problems = requestProblems(method, body)
  if (problems) throw new ContractError(problems)
}

export function validateResponse(method, status, body) {
  const problems = responseProblems(method, status, body)
  if (problems) throw new ContractError(problems)
}

export { spec }
