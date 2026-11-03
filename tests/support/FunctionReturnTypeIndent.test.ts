import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

/**
 * 関数宣言の戻り値型は `()` の後に改行し、次行の `: 型` を4 spaces下げる。
 * ESLint の --fix が IntelliJ / coding-rules.md の既存レイアウトを壊さないことを検証する。
 */
describe('function declaration return type indentation', () => {
  const eslint = new ESLint({ fix: true })
  const filePath = 'tests/fixtures/useExample.ts'

  it('4 spaces にした戻り値型を保持する', async () => {
    const source = [
      'export function useExample()',
      '    : Promise<void> {',
      '  return Promise.resolve()',
      '}',
      '',
    ].join('\n')

    const [result] = await eslint.lintText(source, { filePath })

    expect(result?.errorCount).toBe(0)
    expect(result?.output ?? source).toBe(source)
  })

  it('行頭のコロンと戻り値型を --fix で4 spacesにする', async () => {
    const source = [
      'export function useExample()',
      ': Promise<void> {',
      '  return Promise.resolve()',
      '}',
      '',
    ].join('\n')

    const [result] = await eslint.lintText(source, { filePath })

    expect(result?.errorCount).toBe(0)
    expect(result?.output).toContain('\n    : Promise<void> {')
  })

  it('experimental: colon on declaration line preserves 4-space return type through --fix', async () => {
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

  it('experimental: only return type indentation is exempt, function body stays enforced', async () => {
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
