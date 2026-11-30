import nextEnv from "@next/env";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

const directory = fileURLToPath(new URL("..", import.meta.url));
const development = process.argv.includes("--dev");
nextEnv.loadEnvConfig(directory, development);

const keys = [
  "NEXT_PUBLIC_FIREBASE_PUSH_API_KEY",
  "NEXT_PUBLIC_FIREBASE_PUSH_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_PUSH_APP_ID",
  "NEXT_PUBLIC_FIREBASE_PUSH_VAPID_KEY",
];

await build({
  absWorkingDir: directory,
  entryPoints: ["src/features/push/firebase-messaging-worker.ts"],
  outfile: "public/firebase-messaging-sw.js",
  platform: "browser",
  format: "iife",
  bundle: true,
  minify: true,
  target: ["es2022"],
  define: {
    "process.env.NODE_ENV": JSON.stringify(development ? "development" : "production"),
    ...Object.fromEntries(keys.map(key => ["process.env." + key, JSON.stringify(process.env[key] ?? "")])),
  },
});
