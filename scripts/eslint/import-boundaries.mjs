import path from "node:path";

/**
 * Layer rules of docs/architecture.md section 2. `no-restricted-imports`
 * matches the text of a static import only; this rule resolves the target, so
 * dynamic imports and relative paths count too.
 */

const DATABASE = /^src\/lib\/db(\/|$)/;
const DATABASE_USERS =
  /^src\/(lib\/db\/|features\/.+\/server\/[^/]+\.repository\.ts$)/;
const FEATURE = /^src\/features\/([^/]+)(?:\/(.+))?$/;
const FEATURE_ENTRY = /^index(\.ts)?$/;

/** The module path of an import, or null when it is computed at run time. */
function specifierOf(node) {
  if (node?.type === "TSLiteralType") return specifierOf(node.literal);
  if (node?.type === "Literal" && typeof node.value === "string") {
    return node.value;
  }
  if (node?.type === "TemplateLiteral" && node.expressions.length === 0) {
    return node.quasis[0].value.cooked;
  }
  return null;
}

/** Repository path of a target, or null for a package. */
function resolveTarget(specifier, importer) {
  if (specifier.startsWith("@/")) {
    return path.posix.join("src", specifier.slice(2));
  }
  if (/^\.\.?(\/|$)/.test(specifier)) {
    return path.posix.join(path.posix.dirname(importer), specifier);
  }
  return null;
}

export const importBoundaries = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      database: "Only repository files may import database access.",
      feature: "Import feature modules through their public index.",
    },
  },
  create(context) {
    const importer = path
      .relative(context.cwd, context.filename)
      .replaceAll(path.sep, "/");
    const ownFeature = FEATURE.exec(importer)?.[1];
    // The Worker entry runs the retention purge without a repository.
    const mayUseDatabase =
      DATABASE_USERS.test(importer) || importer.startsWith("worker/");

    function check(source) {
      const specifier = specifierOf(source);
      if (specifier === null) return;
      const target = resolveTarget(specifier, importer);
      if (target === null) return;

      if (DATABASE.test(target) && !mayUseDatabase) {
        context.report({ node: source, messageId: "database" });
      }
      const [, feature, inner] = FEATURE.exec(target) ?? [];
      if (
        inner !== undefined &&
        feature !== ownFeature &&
        !FEATURE_ENTRY.test(inner)
      ) {
        context.report({ node: source, messageId: "feature" });
      }
    }

    return {
      ImportDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      TSImportType: (node) => check(node.source ?? node.argument),
    };
  },
};
