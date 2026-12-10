import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";

export default defineConfig({
  site: "https://gotit-shopping-intelligence.pages.dev",
  trailingSlash: "always",
  output: "server",
  adapter: cloudflare()
});
