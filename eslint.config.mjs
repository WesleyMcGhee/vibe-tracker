import { defineConfig, globalIgnores } from "eslint/config";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

/**
 * Server actions in this repo report failure by returning an error string, so
 * `await deleteEntry(id)` as a bare statement silently drops the failure.
 */
const noIgnoredActionResult = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      ignored:
        "'{{name}}' returns an error string on failure, which is discarded here. Check it and show the user, e.g. `const error = await {{name}}(...); if (error) toast.error(error);`",
    },
  },
  create(context) {
    const actions = new Set();
    return {
      ImportDeclaration(node) {
        if (!node.source.value.startsWith("@/app/actions/")) return;
        for (const specifier of node.specifiers) actions.add(specifier.local.name);
      },
      "ExpressionStatement CallExpression"(node) {
        if (node.callee.type !== "Identifier" || !actions.has(node.callee.name)) return;
        let parent = node.parent;
        while (parent.type === "AwaitExpression" || parent.type === "UnaryExpression") {
          parent = parent.parent;
        }
        if (parent.type !== "ExpressionStatement") return;
        context.report({ node, messageId: "ignored", data: { name: node.callee.name } });
      },
    };
  },
};

/** Covers `import { useEffect }`, `React.useEffect` and `const { useEffect } = React`. */
const noUseEffect = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      banned:
        "useEffect is banned in this repo. Load data in a Server Component, derive values during render, and respond to user actions in event handlers.",
    },
  },
  create(context) {
    const report = (node) => context.report({ node, messageId: "banned" });
    return {
      "ImportSpecifier[imported.name='useEffect']": report,
      "MemberExpression[property.name='useEffect']": report,
      "ObjectPattern > Property[key.name='useEffect']": report,
    };
  },
};

const restrictedSyntax = [
  {
    selector:
      "CallExpression[callee.property.name='toLocaleDateString']:not(:has(Property[key.name='timeZone']))",
    message:
      "Dates are stored as UTC midnight, so this shows the previous day in US timezones. Pass { timeZone: 'UTC' }.",
  },
  {
    selector:
      "CallExpression[callee.property.name='split'][callee.object.callee.property.name='toISOString'][callee.object.callee.object.type='NewExpression'][callee.object.callee.object.arguments.length=0]",
    message:
      "This is today's date in UTC, which is already tomorrow during the evening in US timezones. Build the default from the user's local date.",
  },
  {
    selector:
      "TSAsExpression[expression.callee.object.name='formData'][expression.callee.property.name='get']",
    message:
      "FormData.get() returns string | File | null, and this cast hides that. Validate the value instead.",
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

const serverActionSyntax = [
  {
    selector: "ThrowStatement",
    message:
      "Return an error string like the other failure paths. A thrown error replaces the page with an error screen, and Next.js hides its message in production.",
  },
  {
    selector: "IfStatement[test.name='error'] > ReturnStatement:not([argument])",
    message: "This swallows the failure. Return an error string so the caller can show it.",
  },
];

const eslintConfig = defineConfig([
  ...compat.extends("eslint-config-next/core-web-vitals"),
  ...compat.extends("eslint-config-next/typescript"),

  {
    files: ["**/*.{js,mjs,ts,tsx}"],
    plugins: {
      local: {
        rules: {
          "no-ignored-action-result": noIgnoredActionResult,
          "no-use-effect": noUseEffect,
        },
      },
    },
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
      ],
      "no-restricted-syntax": ["error", ...restrictedSyntax],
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
    rules: {
      "no-restricted-syntax": ["error", ...restrictedSyntax, ...serverActionSyntax],
    },
  },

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
    files: ["lib/prisma.ts"],
    rules: { "@typescript-eslint/no-restricted-imports": "off" },
  },

  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "lib/generated/**",
  ]),
]);

export default eslintConfig;
