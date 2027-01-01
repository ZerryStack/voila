import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { inject } from "#di";
import { configToken } from "#shared/config";

const config = () => inject(configToken);

/** `__Host-` makes the browser refuse the cookie unless it is secure and for this exact site. Local http can't use it. */
const settings = () => {
  const secure = config().origin.startsWith("https:");
  const options = { path: "/", httpOnly: true, sameSite: "Strict", secure } as const;
  return { name: secure ? "__Host-voila" : "voila", options };
};

export const SessionCookie = {
  read: (c: Context): string | undefined => getCookie(c, settings().name),
  write: (c: Context, token: string, endsAt: Date): void => {
    const { name, options } = settings();
    setCookie(c, name, token, { ...options, expires: endsAt });
  },
  clear: (c: Context): void => {
    const { name, options } = settings();
    deleteCookie(c, name, options);
  },
} as const;
