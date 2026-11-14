export class ContractError extends Error {
  constructor(message: string)
}

export function schemaProblems(name: string, data: unknown): string | null
export function requestProblems(method: string, body: unknown): string | null
export function responseProblems(method: string, status: number, body: unknown): string | null
export function validateRequest(method: string, body: unknown): void
export function validateResponse(method: string, status: number, body: unknown): void
