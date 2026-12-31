import type { AstroCookies } from "astro";
import { env } from "cloudflare:workers";

export const AUTH_COOKIE = "dric_admin";

const SALT = "dric-fun/admin/v1";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 天

const encoder = new TextEncoder();

const readPassword = () => {
  const value = (env as unknown as Record<string, string | undefined>).ADMIN_PASSWORD;
  return value && value.trim() ? value : null;
};

const sha256Hex = async (input: string) => {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
};

const tokenFor = (password: string) => sha256Hex(`${SALT}:${password}`);

const safeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

/** 服务端是否已经配置了管理口令 */
export const isAuthConfigured = () => readPassword() !== null;

/** 校验用户输入的口令 */
export const checkPassword = async (input: string) => {
  const password = readPassword();
  if (!password) return false;
  const [actual, expected] = await Promise.all([tokenFor(input), tokenFor(password)]);
  return safeEqual(actual, expected);
};

/** 校验请求cookie里的登录态 */
export const isAuthed = async (cookies: AstroCookies) => {
  const password = readPassword();
  const cookie = cookies.get(AUTH_COOKIE)?.value;
  if (!password || !cookie) return false;
  return safeEqual(cookie, await tokenFor(password));
};

/** 登录成功后写入的cookie；口令一旦更换，旧cookie自动失效 */
export const grantAuth = async (cookies: AstroCookies, password: string, secure: boolean) => {
  cookies.set(AUTH_COOKIE, await tokenFor(password), {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
};

export const revokeAuth = (cookies: AstroCookies) => {
  cookies.delete(AUTH_COOKIE, { path: "/" });
};

/** 只允许站内相对路径，避免被当成跳转跳板 */
export const safeNext = (value: unknown) => {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
};
