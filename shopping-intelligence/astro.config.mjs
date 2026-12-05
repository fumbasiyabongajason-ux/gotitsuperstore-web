import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  build: {
    format: "directory"
  },
  site: "https://shopping-intelligence.example"
});
