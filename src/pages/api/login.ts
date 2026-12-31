import type { APIRoute } from "astro";
import { checkPassword, grantAuth, isAuthConfigured, safeNext } from "../../lib/auth";

export const POST: APIRoute = async ({ request, cookies, url, redirect }) => {
  const form = await request.formData().catch(() => null);
  const next = safeNext(form?.get("next"));
  const back = (code: string) => redirect(`/login?error=${code}&next=${encodeURIComponent(next)}`, 303);

  if (!isAuthConfigured()) return back("config");

  const password = form?.get("password");
  if (typeof password !== "string" || !password.trim()) return back("empty");
  if (!(await checkPassword(password))) return back("bad");

  await grantAuth(cookies, password, url.protocol === "https:");
  return redirect(next, 303);
};
