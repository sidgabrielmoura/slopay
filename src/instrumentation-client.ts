import { init } from "@sentry/nextjs";
import { config as configureZod } from "zod";
import { sentryOptions } from "@/lib/sentry-options";

// Skip Zod's dynamic compilation probe under the production CSP.
if (process.env.NODE_ENV === "production") configureZod({ jitless: true });

if (sentryOptions.enabled) {
  init({
    ...sentryOptions,
    integrations: (defaults) => defaults.filter(({ name }) => !["BrowserSession", "Breadcrumbs", "Replay", "ReplayCanvas"].includes(name)),
  });
}
