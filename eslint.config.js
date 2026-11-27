import js from '@eslint/js';
import globals from 'globals';

export default [
    { ignores: ['node_modules/', 'assets/', 'coverage/'] },
    js.configs.recommended,
    {
        files: ['src/**/*.js'],
        languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: globals.browser },
    },
    {
        // theme.js is a classic script loaded in <head>, not a module.
        files: ['src/js/theme.js'],
        languageOptions: { sourceType: 'script' },
    },
    {
        files: ['tests/**/*.js', 'scripts/**/*.mjs', 'eslint.config.js'],
        languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: globals.node },
    },
    {
        rules: {
            'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
            'prefer-const': 'error',
            eqeqeq: ['error', 'smart'],
        },
    },
];
