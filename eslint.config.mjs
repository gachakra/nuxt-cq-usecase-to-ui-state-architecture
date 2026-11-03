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
              // IntelliJと共有する、引数・戻り値型・チェーンの継続幅4を維持する。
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
                // 関数宣言の `():\n    ReturnType` の継続行は IDE の整形を許容する。
                // この selector は4 spacesの強制ではなく、該当型注釈の indent 検査除外。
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
