import tseslint from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";

export default [
  ...tseslint.configs.recommended,
  {rules: {"@typescript-eslint/no-unused-vars": ["error", { "varsIgnorePattern": "^_" }]}},
  {
    files: ["frontend/**/*.tsx", "frontend/**/*.ts"],
    plugins: { "react-hooks": hooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error"
    }
  }
];
