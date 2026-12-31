import type { APIRoute } from "astro";
import { revokeAuth } from "../../lib/auth";

export const POST: APIRoute = async ({ cookies, redirect }) => {
  revokeAuth(cookies);
  return redirect("/", 303);
};
