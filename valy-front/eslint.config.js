// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

/** Each part of the app has its own selector prefix. */
function selectorPrefix(prefix) {
  return {
    '@angular-eslint/directive-selector': [
      'error',
      { type: 'attribute', prefix, style: 'camelCase' },
    ],
    '@angular-eslint/component-selector': [
      'error',
      { type: 'element', prefix, style: 'kebab-case' },
    ],
  };
}

/** Forbids imports matching `group`, with an explanation. */
function forbidImports(group, message) {
  return { 'no-restricted-imports': ['error', { patterns: [{ group, message }] }] };
}

module.exports = defineConfig([
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: selectorPrefix('app'),
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {},
  },

  // ---- Boundaries: the presentation and the site are independent. ----
  // Only the shell (src/app/app.* and src/app/shell/) composes them, through
  // their public API (`@presentation`, `@site`).
  {
    files: ['src/app/presentation/**/*.ts'],
    rules: {
      ...selectorPrefix('pres'),
      ...forbidImports(
        ['@site', '@site/*', '**/site', '**/site/**', '**/shell', '**/shell/**', '**/app', '**/app.*'],
        'The presentation must not depend on the site or the shell.',
      ),
    },
  },
  {
    files: ['src/app/site/**/*.ts'],
    rules: {
      ...selectorPrefix('site'),
      ...forbidImports(
        ['@presentation', '@presentation/*', '**/presentation', '**/presentation/**', '**/shell', '**/shell/**', '**/app', '**/app.*'],
        'The site must not depend on the presentation or the shell.',
      ),
    },
  },
  {
    files: ['src/app/*.ts', 'src/app/shell/**/*.ts'],
    rules: forbidImports(
      ['**/presentation', '**/presentation/**', '**/site', '**/site/**', '@presentation/*', '@site/*'],
      "Import the presentation and the site only through '@presentation' and '@site'.",
    ),
  },
]);
