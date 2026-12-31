import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";

export const POST: APIRoute = async ({ request }) => {
  const data = await request.json<{ name?: string; content?: string }>().catch(() => null);
  if (!data) return new Response("请求体不是合法 JSON", { status: 400 });

  const name = (data.name ?? "").trim().slice(0, 24);
  const content = (data.content ?? "").trim().slice(0, 500);

  if (!name || !content) return new Response("名字和内容都不能为空", { status: 400 });

  const row = await env.DB.prepare(
    "INSERT INTO messages (name, content) VALUES (?, ?) RETURNING id, name, content, created_at",
  )
    .bind(name, content)
    .first<{ id: number; name: string; content: string; created_at: string }>()
    .catch(() => null);

  if (!row) return new Response("数据库未就绪，先执行 D1 migrations", { status: 500 });

  return Response.json({ message: row });
};
