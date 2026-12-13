import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: "http://127.0.0.1:5174",
    headless: true,
    channel: process.env.CI ? undefined : "chrome",
  },
  webServer: {
    command: "npm run dev -- --port 5174 --strictPort",
    url: "http://127.0.0.1:5174",
    reuseExistingServer: false,
    env: {
      VITE_API_URL: "http://127.0.0.1:8000",
      VITE_SUPABASE_URL: "https://roamcraft-test.supabase.co",
      VITE_SUPABASE_ANON_KEY: "sb_publishable_automated_test_only",
    },
  },
  reporter: "list",
});
