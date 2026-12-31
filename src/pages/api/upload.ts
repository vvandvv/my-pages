import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { isAuthed } from "../../lib/auth";

const MAX_SIZE = 25 * 1024 * 1024; // 25MB，与 Workers 请求体上限一致

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!(await isAuthed(cookies))) return new Response("需要管理口令", { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return new Response("没有收到文件", { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return new Response("文件超过 25MB", { status: 413 });
  }

  // 只保留安全字符，避免 key 里出现奇怪的东西
  const safeName = (file.name || "file").replace(/[^\w.\-\u4e00-\u9fa5]/g, "_").slice(-80);
  const key = `${Date.now()}-${safeName}`;

  await env.FILES.put(key, file.stream(), {
    httpMetadata: { contentType: file.type || "application/octet-stream" },
  });

  return Response.json({ key, size: file.size });
};
