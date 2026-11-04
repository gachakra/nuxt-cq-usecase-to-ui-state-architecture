import stylistic from '@stylistic/eslint-plugin'
import tsParser from '@typescript-eslint/parser'
import vueParser from 'vue-eslint-parser'

// 暫定運用の任意実行indent調整。recommended presetやTemplate / CSSの規則は使用しない。
export default [
  { ignores: ['.nuxt/**', '.output/**', '.cache/**', '.pnpm-store/**', 'dist/**', 'coverage/**', 'node_modules/**', '.codex-metrics/**'] },
  {
      files:           ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts,vue}'],
      languageOptions: { parser: tsParser },
      plugins:         { '@stylistic': stylistic },
      rules:           {
          '@stylistic/indent': ['error', 2, {
              // 数値は基本幅2 spacesの倍率。object literalと型リテラルの内側を4にする。
              ObjectExpression:    2,
              // 引数・チェーン等の継続幅4。`():` の次行の戻り値型は下記 ignoredNodes で許容する。
              CallExpression:      { arguments: 2 },
              FunctionDeclaration: { parameters: 2, returnType: 2 },
              FunctionExpression:  { parameters: 2 },
              MemberExpression:    2,
              // これらの既存の改行・alignmentはIntelliJ / 記述規約に委ねる。
              // ObjectExpressionの値はObjectPatternにも流用されるため、分割代入は除外する。
              ignoredNodes:        [
                'ObjectPattern',
                'VariableDeclarator',
                'ArrowFunctionExpression[expression=true]',
                'ConditionalExpression',
                'LogicalExpression',
                'BinaryExpression',
                'TSConditionalType',
                'TSIndexedAccessType',
                // `():` の次行へ4 spaces下げた戻り値型を許容。ESLintはその行の4 spacesを強制しない。
                // FunctionDeclaration の他の Indent 検査（body / parameters）は維持する。
                'FunctionDeclaration > TSTypeAnnotation',
                'TSMethodSignature',
                'TSFunctionType',
                'TSTypeParameterInstantiation',
                'TSTypeParameterDeclaration',
              ],
          }],
      },
  },
  {
      files:           ['**/*.vue'],
      languageOptions: {
          parser:        vueParser,
          parserOptions: { parser: tsParser },
      },
  },
]
