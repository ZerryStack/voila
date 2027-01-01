import { z } from "zod";

const ConfigSchema = z.object({
  /** Long enough that guessing it against the rate limit is hopeless. */
  SETUP_CODE: z.string().min(16, "SETUP_CODE must be at least 16 characters."),
  /** Where the site is served. Netlify sets URL to the site's main address; SITE_ORIGIN overrides it for local work. */
  SITE_ORIGIN: z.url().optional(),
  URL: z.url().optional(),
});

export interface Config {
  setupCode: string;
  origin: string;
  /** The domain passkeys are bound to. */
  domain: string;
}

export const readConfig = (env: Record<string, string | undefined>): Config => {
  const parsed = ConfigSchema.parse(env);
  const address = parsed.SITE_ORIGIN ?? parsed.URL;
  if (!address) throw new Error("Set SITE_ORIGIN, or deploy on Netlify, which sets URL.");
  const { origin, hostname } = new URL(address);
  return { setupCode: parsed.SETUP_CODE, origin, domain: hostname };
};
