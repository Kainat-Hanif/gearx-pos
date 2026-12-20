import { defineConfig } from "@playwright/test";

// Runs the E2E tests on the GearX POS frontend (http://localhost:3000).
// Start the backend (npm start) and the frontend (npm run dev) before running the tests.
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    // Uses the Microsoft Edge already installed on the laptop (no browser download needed)
    channel: process.env.PW_CHANNEL || "msedge",
    screenshot: "on",
    trace: "retain-on-failure",
  },
});
