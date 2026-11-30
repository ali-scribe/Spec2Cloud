import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

// Raw HTML is banned everywhere: API text (names, notes, dropped pricing keys,
// risks, messages) is untrusted and must render as text. The only exception is
// the Mermaid SVG insertion in DiagramView (design.md, Security).
const NO_RAW_HTML = [
  "error",
  {
    selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
    message: "Render API text as text. Raw HTML is allowed only in DiagramView (Mermaid SVG).",
  },
  {
    selector: "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]",
    message: "Do not assign HTML strings. Raw HTML is allowed only in DiagramView (Mermaid SVG).",
  },
  {
    selector: "CallExpression[callee.property.name=/^(insertAdjacentHTML|write|writeln)$/]",
    message: "Do not insert HTML strings.",
  },
];

export default defineConfig([
  globalIgnores(["dist", "node_modules", "coverage", "test-results", "playwright-report", "blob-report"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, tseslint.configs.recommended, reactHooks.configs.flat.recommended],
    languageOptions: { ecmaVersion: 2024, globals: globals.browser },
    rules: {
      "no-restricted-syntax": NO_RAW_HTML,
      eqeqeq: ["error", "always"],
      "no-console": ["error", { allow: ["warn", "error"] }],
    },
  },
  {
    files: ["src/components/results/DiagramView.tsx"],
    rules: { "no-restricted-syntax": "off" },
  },
  {
    files: ["*.config.{js,ts}", "eslint.config.js"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.js"],
    extends: [js.configs.recommended],
  },
]);
