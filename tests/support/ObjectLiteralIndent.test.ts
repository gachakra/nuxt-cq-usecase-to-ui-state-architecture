import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

/**
 * Nested Object Literal / Conditional Spread の閉じ括弧と、既存の
 * `@stylistic/indent` 設定を回帰検証する。
 *
 * ESLint --fix によって意図した改行やインデントが再変更されないことを確認する。
 */
describe('nested object literal indentation', () => {
  const eslint = new ESLint({ fix: true })

  it('BudgetMapper と CostEstimate の Object Literal の配置を保持する', async () => {
    const results = await eslint.lintFiles([
      'app/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/mappers/BudgetMapper.ts',
      'app/contexts/TravelPlanner/kernel/CostEstimate/domain/entities/CostEstimate.ts',
    ])

    for (const result of results) {
      expect(result.errorCount).toBe(0)
      expect(result.warningCount).toBe(0)
      expect(result.output).toBeUndefined()
    }
  })
})
