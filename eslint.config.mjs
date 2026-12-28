import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [
  ...next,
  ...ts,
  { ignores: [".next/**", "node_modules/**", "private/**", ".trail/**", "playwright-report/**", "test-results/**", "next-env.d.ts"] },
  {
    // The browser talks to our own API only. Providers stay on the server.
    files: ["src/app/**/*.tsx", "src/components/**", "src/features/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [{ group: ["@/providers/*", "@/server/*"], message: "UI code must not import providers or server code." }] }] },
  },
];
export default config;
