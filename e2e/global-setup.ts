import type { FullConfig } from "@playwright/test";

/** Stops the run before any write if the server isn't using the test database. */
export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0].use.baseURL;
  const response = await fetch(`${baseURL}/settings`);
  const html = await response.text();
  if (!html.includes("E2E Test Database")) {
    throw new Error("The server is not using the e2e test database. Refusing to run.");
  }
}
