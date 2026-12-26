export class ContractError extends Error {
  constructor(message: string)
}

export function schemaErrors(name: string, data: unknown): unknown[] | null
export function requestSchemaName(method: string, pathTemplate: string): string | null
export function responseErrors(method: string, pathTemplate: string, status: number, body: unknown): unknown[] | null
export function schemaProblems(name: string, data: unknown): string | null
export function requestProblems(method: string, body: unknown): string | null
export function responseProblems(method: string, status: number, body: unknown): string | null
export function validateRequest(method: string, body: unknown): void
export function validateResponse(method: string, status: number, body: unknown): void
