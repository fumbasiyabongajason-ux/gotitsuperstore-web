import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";

export default defineConfig({
  site: "https://gotit-shopping-intelligence.fumbasiyabongajason.workers.dev",
  trailingSlash: "always",
  output: "server",
  adapter: cloudflare()
});
