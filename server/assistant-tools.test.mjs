// id: ADR-2026-12-29-fvt
import { toolListProblems } from '@rbe/orgme-contract'
import { describe, expect, it } from 'vitest'
import { LABEL, OPTS } from '../shared/diary.mjs'
import { schemaErrors, spec } from '../shared/validate.mjs'
import { assistantTools } from './assistant-tools.mjs'

const tool = (name) => assistantTools.find((t) => t.name === name)

describe('the tools for the assistant', () => {
  it('follow rule 17 of the contract and the schema of GET /tools', () => {
    expect(toolListProblems({ tools: assistantTools })).toEqual([])
    expect(schemaErrors('ToolList', { tools: assistantTools })).toBeNull()
  })

  it('reach no host outside the machine and never ask the AI', () => {
    for (const { name, external, path } of assistantTools) {
      expect(external, name).toBe(false)
      expect(path, name).not.toMatch(/recipe-suggestions|recipe-adaptations|\/jobs/)
    }
  })

  it('say what the method does to the data', () => {
    for (const { name, method, kind } of assistantTools) {
      expect(kind, name).toBe({ GET: 'read', DELETE: 'delete', POST: 'write', PUT: 'write' }[method])
    }
  })

  it('change no person, profile, trip, or vote, and delete no flat', () => {
    const changing = assistantTools.filter((tool) => tool.kind !== 'read').map((tool) => tool.name)
    expect(changing).toEqual([
      'add_meal',
      'change_meal',
      'delete_meal',
      'set_day',
      'add_recipe',
      'change_recipe',
      'delete_recipe',
      'set_presence',
      'remove_presence',
      'plan_meal',
      'replace_day_meals',
      'change_flat',
      'set_fridge_item',
      'delete_fridge_item',
    ])
  })

  // id: ADR-2026-12-25-qth
  it('change a fridge only one ingredient at a time', () => {
    expect(tool('change_flat').input.properties).toHaveProperty('notes')
    expect(tool('change_flat').input.properties).not.toHaveProperty('fridgeContents')
    expect(Object.keys(tool('set_fridge_item').input.properties)).toEqual([
      'id',
      'ingredient',
      'quantity',
      'unit',
      'expiresAt',
    ])
  })

  it('hold the whole input without a reference into the contract', () => {
    expect(JSON.stringify(assistantTools)).not.toContain('$ref')
    expect(tool('change_meal').input.required).toEqual(['id'])
    expect(tool('change_meal').input.properties.sym.properties.winde).toMatchObject({ minimum: 0, maximum: 3 })
    expect(tool('list_meals').input.required).toEqual([])
    expect(tool('add_meal').input.required).toEqual(['datum', 'mahlzeit'])
  })

  it('offer the same words as the form of the page', () => {
    const schemas = spec.components.schemas
    for (const name of ['EintragInput', 'EintragPatch']) {
      const fields = schemas[name].properties
      for (const field of ['mahlzeit', 'ort', 'portion', 'tempo', 'backHerkunft', 'backTeig', 'beginn'])
        expect(fields[field].enum, field).toEqual(['', ...OPTS[field]])
      expect(fields.zubereitung.items.enum).toEqual(OPTS.zubereitung)
      expect(fields.marker.items.enum).toEqual(Object.keys(LABEL))
    }
    for (const field of ['stuhl', 'schlaf', 'stress'])
      expect(schemas.TagPatch.properties[field].enum, field).toEqual(['', ...OPTS[field]])
  })
})
