import eslintConfigPrettier from "eslint-config-prettier/flat";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

import { importBoundaries } from "./scripts/eslint/import-boundaries.mjs";

const editorRuntimePattern = {
  group: ["@tiptap/*", "@tiptap/*/**"],
  message:
    "Only src/features/post/content/editor may import the TipTap runtime; public pages must not bundle the editor.",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}", "worker/**/*.ts"],
    plugins: {
      architecture: { rules: { "import-boundaries": importBoundaries } },
    },
    rules: { "architecture/import-boundaries": "error" },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/features/post/content/editor/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [editorRuntimePattern] }],
    },
  },
  eslintConfigPrettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "dist/**",
    "next-env.d.ts",
    "worker-configuration.d.ts",
  ]),
]);

export default eslintConfig;
