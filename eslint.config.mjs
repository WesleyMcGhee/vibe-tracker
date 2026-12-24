import { defineConfig, globalIgnores } from "eslint/config";
import { FlatCompat } from "@eslint/eslintrc";
import localRules from "./eslint-rules/index.mjs";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

/** Work that has one shared helper. Only the helper's own file, its `home`, may do it by hand. */
const helperSyntax = [
  {
    home: "lib/format.ts",
    selector: "CallExpression[callee.property.name=/^toLocale(Date|Time)String$/]",
    message:
      "Use formatDate or formatDateRange from '@/lib/format'. Dates are stored as UTC midnight, so formatting them by hand shows the previous day in US timezones.",
  },
  {
    home: "lib/format.ts",
    selector: ":matches(NewExpression, CallExpression)[callee.object.name='Intl'][callee.property.name='DateTimeFormat']",
    message: "Use formatDate or formatDateRange from '@/lib/format', which format in UTC.",
  },
  {
    home: "lib/money.ts",
    selector:
      ":matches(CallExpression[callee.property.name='toLocaleString'], :matches(NewExpression, CallExpression)[callee.object.name='Intl'][callee.property.name='NumberFormat'])",
    message:
      "Use formatMoney (dollars) or formatCents (cents) from '@/lib/money'. For a plain count, disable this line and say so.",
  },
  {
    home: "lib/money.ts",
    selector:
      ":matches(TemplateElement[tail=false][value.raw=/\\$$/], JSXText[value=/\\$$/] + JSXExpressionContainer, BinaryExpression[operator='+'] > Literal.left[value=/\\$$/])",
    message:
      "A raw number after a dollar sign prints like $12.299999999999999. Use formatMoney (dollars) or formatCents (cents) from '@/lib/money'.",
  },
  {
    home: "lib/invoice.ts",
    selector:
      "BinaryExpression[operator='*'] > :matches(MemberExpression[property.name='riders'], Identifier[name='riders'])",
    message: "Use riderTotal, entryTotal or periodTotals from '@/lib/invoice', so every page and the PDF agree. If this is not about money, disable this line and say so.",
  },
];

const restrictedSyntax = [
  {
    selector:
      "MemberExpression[object.callee.property.name='toISOString'][object.callee.object.type='NewExpression'][object.callee.object.arguments.length=0]",
    message:
      "This is today's date in UTC, which is already tomorrow during the evening in US timezones. Use localToday from '@/lib/format' in the browser.",
  },
  {
    selector: "JSXOpeningElement[name.name='form'] > JSXAttribute[name.name='action']",
    message:
      "`action` clears the fields after a failed save and drops the returned error. Use onSubmit and toast.error, as components/company-dialog.tsx does.",
  },
  {
    selector:
      ":matches(CatchClause:not([param]), CallExpression[callee.property.name='catch'] > ArrowFunctionExpression[params.length=0])",
    message: "This hides the failure. Catch the error and log it with console.error, or use tryCatch from '@/lib/utils/tryCatch'.",
  },
  {
    // `globalThis as unknown as {...}` is the standard Prisma singleton pattern.
    selector:
      "TSAsExpression[expression.type='TSAsExpression'][expression.typeAnnotation.type='TSUnknownKeyword']:not([expression.expression.name='globalThis'])",
    message: "`as unknown as T` turns off type checking. Narrow the value or use a typed API.",
  },
  {
    selector:
      "JSXOpeningElement[name.name='Button']:has(JSXAttribute[name.name='size'][value.value=/^icon/]):not(:has(JSXAttribute[name.name='aria-label']))",
    message: "Icon-only buttons need an aria-label so screen readers can announce them.",
  },
];

const IF_ERROR = "IfStatement[test.name=/error$/i]";
const RETURNS_NOTHING =
  ":matches(:not([argument]), [argument.type='Identifier'][argument.name='undefined'], [argument.raw='null'], [argument.type='ObjectExpression'][argument.properties.length=0])";

const serverActionSyntax = [
  {
    selector: "ThrowStatement",
    message:
      "Return an error string like the other failure paths. A thrown error replaces the page with an error screen, and Next.js hides its message in production.",
  },
  {
    selector:
      `${IF_ERROR} > ReturnStatement.consequent${RETURNS_NOTHING}, ${IF_ERROR} > BlockStatement.consequent > ReturnStatement${RETURNS_NOTHING}`,
    message: "This swallows the failure. Return an error string so the caller can show it.",
  },
  {
    selector:
      "ExportNamedDeclaration > FunctionDeclaration:not([returnType]), ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression:not([returnType])",
    message: "Declare the return type, `Promise<string | undefined>`, so callers can see that the action can fail.",
  },
  {
    selector: "NewExpression[callee.name='Date'][arguments.length>0]",
    message: "Use parseDate from '@/lib/form-data'. new Date(text) accepts impossible days and mistyped years.",
  },
];

/** The ban list for one file: everything except the helpers that live there. */
function syntaxBan(home, extra = []) {
  const helpers = helperSyntax
    .filter((ban) => ban.home !== home)
    .map(({ selector, message }) => ({ selector, message }));
  return ["error", ...helpers, ...restrictedSyntax, ...extra];
}

const helperHomes = [...new Set(helperSyntax.map((ban) => ban.home))];

const eslintConfig = defineConfig([
  ...compat.extends("eslint-config-next/core-web-vitals"),
  ...compat.extends("eslint-config-next/typescript"),

  {
    files: ["**/*.{js,mjs,ts,tsx}"],
    plugins: { local: { rules: localRules } },
    rules: {
      eqeqeq: "error",
      "no-var": "error",
      "prefer-const": "error",
      radix: "error",
      "no-console": ["error", { allow: ["warn", "error"] }],
      "no-restricted-globals": [
        "error",
        { name: "isNaN", message: "Use Number.isNaN, which doesn't coerce its argument." },
        { name: "isFinite", message: "Use Number.isFinite, which doesn't coerce its argument." },
        { name: "parseFloat", message: "Use parseNumber from '@/lib/form-data'. parseFloat reads '12abc' as 12." },
        { name: "parseInt", message: "Use parseNumber from '@/lib/form-data'. parseInt reads '12abc' as 12." },
      ],
      "no-restricted-properties": [
        "error",
        { object: "Number", property: "parseFloat", message: "Use parseNumber from '@/lib/form-data'." },
        { object: "Number", property: "parseInt", message: "Use parseNumber from '@/lib/form-data'." },
      ],
      "no-restricted-syntax": syntaxBan(),
      "local/no-ignored-action-result": "error",
      "local/no-use-effect": "error",
      "react-hooks/exhaustive-deps": "error",
      "react/button-has-type": "error",
      "react/no-array-index-key": "error",
      "react/no-unstable-nested-components": "error",
      "jsx-a11y/click-events-have-key-events": "error",
      "jsx-a11y/no-static-element-interactions": "error",
    },
  },

  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // `const [_, error] = await tryCatch(...)` is the house style.
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" },
      ],
      "local/no-raw-form-data": "error",
      "local/no-redundant-date": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/no-unsafe-argument": "error",
      "@typescript-eslint/no-unsafe-assignment": "error",
      "@typescript-eslint/no-unsafe-call": "error",
      "@typescript-eslint/no-unsafe-member-access": "error",
      "@typescript-eslint/no-unsafe-return": "error",
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/switch-exhaustiveness-check": [
        "error",
        { requireDefaultForNonUnion: true },
      ],
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "@prisma/client", message: "Import { prisma } from '@/lib/prisma'." },
            {
              name: "jspdf",
              message: "Load it with `await import('jspdf')` inside the handler to keep it out of the main bundle.",
              allowTypeImports: true,
            },
            {
              name: "jspdf-autotable",
              message: "Load it with `await import('jspdf-autotable')` inside the handler to keep it out of the main bundle.",
              allowTypeImports: true,
            },
          ],
          patterns: [
            {
              group: ["**/generated/prisma/**"],
              message: "Import { prisma } from '@/lib/prisma'.",
              allowTypeImports: true,
            },
          ],
        },
      ],
    },
  },

  {
    files: ["app/actions/**/*.ts"],
    rules: { "no-restricted-syntax": syntaxBan(undefined, serverActionSyntax) },
  },

  ...helperHomes.map((home) => ({
    files: [home],
    rules: { "no-restricted-syntax": syntaxBan(home) },
  })),

  {
    // Skeletons repeat static placeholders with `[...Array(n)].map((_, i) => ...)`,
    // which never reorder, so index keys are safe here.
    files: ["app/**/loading.tsx"],
    rules: {
      "react/no-array-index-key": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
    },
  },

  {
    // Generated by shadcn, which labels icon buttons with `sr-only` text instead.
    files: ["components/ui/**/*.tsx"],
    rules: { "no-restricted-syntax": "off" },
  },

  {
    files: ["lib/form-data.ts"],
    rules: { "local/no-raw-form-data": "off" },
  },

  {
    files: ["lib/prisma.ts"],
    rules: { "@typescript-eslint/no-restricted-imports": "off" },
  },

  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "lib/generated/**",
    "e2e/.tmp/**",
  ]),
]);

export default eslintConfig;
