import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  globalIgnores([
    ".next/**",
    "node_modules/**",
    "out/**",
    ".open-next/**",
    ".wrangler/**",
    "freebuff-sites-build/**",
    ".tools/**",
  ]),
]);
