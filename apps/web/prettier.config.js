/** @type {import("prettier-plugin-svelte").PrettierConfig} */
const config = {
  useTabs: false,
  tabWidth: 2,
  printWidth: 100,
  semi: true,
  singleQuote: true,
  trailingComma: 'all',
  arrowParens: 'always',
  bracketSpacing: true,
  bracketSameLine: false,
  singleAttributePerLine: false,
  endOfLine: 'lf',
  proseWrap: 'preserve',
  plugins: ['prettier-plugin-svelte'],
  overrides: [
    {
      files: '*.svelte',
      options: {
        parser: 'svelte',
        svelteSortOrder: 'options-scripts-markup-styles',
        svelteAllowShorthand: true,
        svelteIndentScriptAndStyle: true,
      },
    },
    {
      files: ['*.css', '*.json', '*.jsonc'],
      options: {
        singleQuote: false,
      },
    },
  ],
};

export default config;
