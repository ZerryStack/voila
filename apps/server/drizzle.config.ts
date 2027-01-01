import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/shared/database/schema.ts",
  // Netlify applies only what it finds in this folder at the repository root.
  out: "../../netlify/database/migrations",
});
