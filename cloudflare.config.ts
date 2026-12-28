import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "zyltoai-dev-website",
    compatibilityDate: "2026-12-27",
    domains: ["zyltoai.dev", "www.zyltoai.dev"],
    assets: {
      notFoundHandling: "404-page",
    },
  },
});
