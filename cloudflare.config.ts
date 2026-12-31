import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "dric-fun",
    compatibilityDate: "2026-12-31",
    compatibilityFlags: ["nodejs_compat"],
    env: {
      // D1 数据库：留言板
      DB: bindings.d1({ name: "dric-fun-db", id: "0cef404c-c9d5-4b83-8f8c-60f689c81563" }),
      // R2 存储桶：文件上传
      FILES: bindings.r2({ name: "dric-fun-files" }),
    },
    // 自定义域名。首次 deploy 时 Cloudflare 会自动签发证书并绑定。
    // 前提：dric.fun 这个 zone 已经托管在同一个 Cloudflare 账号下。
    domains: [{ hostname: "pages.dric.fun", production: true, previews: false }],
  },
});
