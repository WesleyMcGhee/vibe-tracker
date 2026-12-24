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

    /** Follows the call's value outward until something reads it or drops it. */
    function isDropped(node) {
      const { parent } = node;
      switch (parent.type) {
        case "ExpressionStatement":
          return true;
        case "UnaryExpression":
          return parent.operator === "void";
        case "AwaitExpression":
          return isDropped(parent);
        case "MemberExpression": {
          // A `.then` callback that takes the result has read it. `.catch` and `.finally` pass it on.
          const chained = parent.parent;
          if (parent.object !== node || chained.type !== "CallExpression") return false;
          const [callback] = chained.arguments;
          if (parent.property.name === "then" && callback?.params?.length > 0) return false;
          return isDropped(chained);
        }
        case "ArrowFunctionExpression":
          // startTransition(() => action()) hands the result to React, which ignores it.
          return parent.parent.type === "CallExpression" && /^start[A-Z]/.test(parent.parent.callee.name ?? "");
        default:
          return false;
      }
    }

    return {
      ImportDeclaration(node) {
        if (!/(^|\/)actions\//.test(node.source.value)) return;
        for (const specifier of node.specifiers) actions.add(specifier.local.name);
      },
      CallExpression(node) {
        if (node.callee.type !== "Identifier" || !actions.has(node.callee.name)) return;
        if (isDropped(node)) context.report({ node, messageId: "ignored", data: { name: node.callee.name } });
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

/** `new Date(period.startDate)` where the value is a Date already. Needs type information. */
const noRedundantDate = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      redundant:
        "This value is already a Date. Use it as it is, or copy it with `new Date(date.getTime())` if you are about to change it.",
    },
  },
  create(context) {
    const services = context.sourceCode.parserServices;
    return {
      "NewExpression[callee.name='Date'][arguments.length=1]"(node) {
        const type = services.getTypeAtLocation(node.arguments[0]);
        if (type.getSymbol()?.getName() === "Date") context.report({ node, messageId: "redundant" });
      },
    };
  },
};

/** `formData.get("name") as string`, whatever the variable is called. Needs type information. */
const noRawFormData = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      raw: "Use text(formData, key) from '@/lib/form-data', then parseDate or parseNumber. FormData.get() returns string | File | null.",
    },
  },
  create(context) {
    const services = context.sourceCode.parserServices;
    return {
      "CallExpression[callee.property.name=/^get(All)?$/]"(node) {
        const type = services.getTypeAtLocation(node.callee.object);
        if (type.getSymbol()?.getName() === "FormData") context.report({ node, messageId: "raw" });
      },
    };
  },
};

const localRules = {
  "no-ignored-action-result": noIgnoredActionResult,
  "no-raw-form-data": noRawFormData,
  "no-redundant-date": noRedundantDate,
  "no-use-effect": noUseEffect,
};

export default localRules;
