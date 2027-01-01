import type { Context } from "hono";
import { AccessService } from "#features/access/http/access.service";
import { SessionCookie } from "#features/access/http/session-cookie";
import type { SessionGate } from "#shared/http";

export class CookieSessionGate implements SessionGate {
  async check(c: Context): Promise<void> {
    await AccessService.requireSession(SessionCookie.read(c));
  }
}
