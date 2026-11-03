import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

/**
 * `():` の次行に4 spaces下げた戻り値型を ESLint --fix で保持する。
 * ignoredNodes は4 spacesを強制しないが、他の関数本体の Indent は検査する。
 */
describe('function declaration return type indentation', () => {
  const eslint = new ESLint({ fix: true })
  const filePath = 'tests/fixtures/useExample.ts'

  it('colon on declaration line preserves 4-space return type through --fix', async () => {
    const source = [
      'export function useExample():',
      '    Promise<void> {',
      '  return Promise.resolve()',
      '}',
      '',
    ].join('\n')

    const [result] = await eslint.lintText(source, { filePath })

    expect(result?.errorCount).toBe(0)
    expect(result?.output ?? source).toBe(source)
  })

  it('only return type indentation is exempt, function body stays enforced', async () => {
    const source = [
      'export function useExample():',
      '    Promise<void> {',
      'return Promise.resolve()',
      '}',
      '',
    ].join('\n')

    const [result] = await eslint.lintText(source, { filePath })

    expect(result?.errorCount).toBe(0)
    expect(result?.output).toContain('\n    Promise<void> {')
    expect(result?.output).toContain('\n  return Promise.resolve()')
  })
})
