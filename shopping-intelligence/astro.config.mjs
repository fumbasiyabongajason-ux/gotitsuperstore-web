import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";

export default defineConfig({
  site: "https://gotitsuperstore.co.za",
  base: "/intelligence",
  trailingSlash: "always",
  output: "server",
  adapter: cloudflare()
});
