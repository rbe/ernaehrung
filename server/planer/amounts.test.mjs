import { describe, expect, it } from 'vitest'
import { amountOf, writeAmount } from './amounts.mjs'

// id: ADR-2026-12-25-qth

const sizeOf = (quantity, unit = '') => {
  const amount = amountOf({ quantity, unit })
  return amount && [amount.least, amount.kind]
}

describe('rule 15: an amount is a number with a unit', () => {
  it.each([
    ['6', '', 6, 'piece'],
    ['6', 'Stück', 6, 'piece'],
    ['6', 'Stk.', 6, 'piece'],
    ['1,5', 'kg', 1500, 'mass'],
    ['1.5', 'kg', 1500, 'mass'],
    ['0.500', 'kg', 500, 'mass'],
    ['1.000', 'g', 1000, 'mass'],
    ['1.500', 'kg', 1500, 'mass'],
    ['1.500', 'l', 1500, 'volume'],
    ['1.500,5', 'kg', 1500500, 'mass'],
    ['2', 'Zweige', 2, 'sprig'],
    ['1', 'Pfund', 500, 'mass'],
    ['2x', '', 2, 'piece'],
    ['3', 'Köpfe', 3, 'head'],
    ['200 g', '', 200, 'mass'],
    ['200g', 'G', 200, 'mass'],
    ['ca. 200', 'g', 200, 'mass'],
    ['1/2', 'l', 500, 'volume'],
    ['1½', 'L', 1500, 'volume'],
    ['1 1/2', 'l', 1500, 'volume'],
    ['2', 'EL', 30, 'volume'],
    ['2', 'Dosen', 2, 'can'],
    ['3', 'Kästen', 3, 'unit kästen'],
  ])('reads %s %s', (quantity, unit, size, kind) => {
    expect(sizeOf(quantity, unit)).toEqual([size, kind])
  })

  it.each([
    ['', ''],
    ['etwas', ''],
    ['1/0', 'l'],
    ['1.2.3', 'g'],
    ['200 g', 'Packung'],
    ['2 x 3', ''],
  ])('reads no amount in "%s" "%s"', (quantity, unit) => {
    expect(sizeOf(quantity, unit)).toBeNull()
  })

  it('reads both ends of a range', () => {
    expect(amountOf({ quantity: '2-3', unit: '' })).toMatchObject({ least: 2, most: 3 })
    expect(amountOf({ quantity: '2 bis 3', unit: 'kg' })).toMatchObject({ least: 2000, most: 3000 })
  })

  it('writes the rest in the unit of the need, rounded up', () => {
    const write = (size, quantity, unit) => writeAmount(size, amountOf({ quantity, unit }))
    expect(write(700, '1', 'kg')).toEqual({ quantity: '0,7', unit: 'kg' })
    expect(write(1200, '1.5', 'kg')).toEqual({ quantity: '1.2', unit: 'kg' })
    expect(write(1 / 3, '1', '')).toEqual({ quantity: '0,34', unit: '' })
    expect(write(150, '200 g', '')).toEqual({ quantity: '150', unit: 'g' })
  })
})
