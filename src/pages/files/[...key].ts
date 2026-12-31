import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { isAuthed } from "../../lib/auth";

export const GET: APIRoute = async ({ params, cookies, url, redirect }) => {
  if (!(await isAuthed(cookies))) {
    return redirect(`/login?next=${encodeURIComponent(url.pathname)}`, 302);
  }

  const key = params.key;
  if (!key) return new Response("缺少文件名", { status: 400 });

  const object = await env.FILES.get(key);
  if (!object) return new Response("文件不存在", { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "public, max-age=31536000, immutable");

  return new Response(object.body, { headers });
};
