const js = require('@eslint/js');
const tsParser = require('@typescript-eslint/parser');
const tsPlugin = require('@typescript-eslint/eslint-plugin');
const jsdoc = require('eslint-plugin-jsdoc');
const reactHooks = require('eslint-plugin-react-hooks');
const prettier = require('eslint-config-prettier');
const globals = require('globals');

module.exports = [
    {
        ignores: ['src/sw.ts'],
    },
    js.configs.recommended,
    ...tsPlugin.configs['flat/recommended-type-checked'],
    prettier,
    reactHooks.configs.flat.recommended,
    {
        languageOptions: {
            globals: {
                ...globals.browser,
                ...globals.node,
            },
            parser: tsParser,
            parserOptions: {
                project: 'tsconfig.json',
                sourceType: 'module',
            },
        },
        plugins: {
            jsdoc,
        },
        rules: {
            '@typescript-eslint/array-type': 'warn',
            '@typescript-eslint/consistent-type-assertions': 'warn',
            '@typescript-eslint/consistent-type-imports': 'warn',
            '@typescript-eslint/dot-notation': 'warn',
            '@typescript-eslint/no-empty-interface': 'off',
            '@typescript-eslint/no-floating-promises': 'off',
            '@typescript-eslint/no-non-null-assertion': 'off',
            '@typescript-eslint/no-shadow': [
                'warn',
                {
                    hoist: 'all',
                },
            ],
            '@typescript-eslint/no-unused-expressions': 'warn',
            '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
            '@typescript-eslint/prefer-for-of': 'warn',
            '@typescript-eslint/prefer-function-type': 'warn',
            '@typescript-eslint/prefer-namespace-keyword': 'warn',
            '@typescript-eslint/unified-signatures': 'warn',
            'arrow-parens': ['warn', 'as-needed'],
            eqeqeq: ['warn', 'smart'],
            'guard-for-in': 'warn',
            'jsdoc/check-alignment': 'warn',
            'jsdoc/check-indentation': 'warn',
            'max-len': [
                'warn',
                {
                    code: 140,
                },
            ],
            'new-parens': 'warn',
            'no-bitwise': 'warn',
            'no-caller': 'warn',
            'no-console': [
                'warn',
                {
                    allow: [
                        'warn',
                        'dir',
                        'time',
                        'timeEnd',
                        'timeLog',
                        'trace',
                        'assert',
                        'clear',
                        'count',
                        'countReset',
                        'group',
                        'groupEnd',
                        'table',
                        'debug',
                        'info',
                        'dirxml',
                        'error',
                        'groupCollapsed',
                        'Console',
                        'profile',
                        'profileEnd',
                        'timeStamp',
                        'context',
                    ],
                },
            ],
            '@typescript-eslint/no-empty-function': 'warn',
            'no-eval': 'warn',
            'no-new-wrappers': 'warn',
            'no-throw-literal': 'warn',
            'no-trailing-spaces': 'warn',
            'no-undef-init': 'warn',
            'no-unused-labels': 'warn',
            'no-var': 'warn',
            'object-shorthand': 'warn',
            'one-var': ['warn', 'never'],
            'prefer-const': 'warn',
            quotes: ['warn', 'single'],
            radix: 'warn',
            semi: ['warn', 'always'],
            'spaced-comment': [
                'warn',
                'always',
                {
                    markers: ['/'],
                },
            ],
            '@typescript-eslint/no-misused-promises': [
                'error',
                {
                    checksVoidReturn: false,
                },
            ],
        },
    },
];
