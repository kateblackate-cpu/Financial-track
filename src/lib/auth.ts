import { createHash, timingSafeEqual } from "crypto";

export const SESSION_COOKIE_NAME = "kplus_session";

function getAppPassword(): string {
  const pwd = process.env.APP_PASSWORD;
  if (!pwd) {
    throw new Error(
      "APP_PASSWORD не задан. Добавьте его в переменные окружения (см. .env.example)."
    );
  }
  return pwd;
}

function sessionToken(password: string): string {
  return createHash("sha256").update(password).digest("hex");
}

export function verifyPassword(candidate: string): boolean {
  const expected = getAppPassword();
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function createSessionCookieValue(): string {
  return sessionToken(getAppPassword());
}

export function isValidSessionCookie(value: string | undefined): boolean {
  if (!value) return false;
  try {
    const expected = sessionToken(getAppPassword());
    const a = Buffer.from(value);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/** Проверка сессии внутри каждого server action (они доступны прямым POST). */
export async function requireAuth(): Promise<void> {
  const { cookies } = await import("next/headers");
  const store = await cookies();
  if (!isValidSessionCookie(store.get(SESSION_COOKIE_NAME)?.value)) {
    throw new Error("Unauthorized");
  }
}
