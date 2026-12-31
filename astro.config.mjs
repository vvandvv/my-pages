import cloudflare from "@astrojs/cloudflare";
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "server",
  // passthrough：不启用 Cloudflare Images，避免多依赖一个付费能力
  adapter: cloudflare({ imageService: "passthrough" }),
});
