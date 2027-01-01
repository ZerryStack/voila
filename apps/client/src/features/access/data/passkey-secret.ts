import type { Ceremony } from "@voila/types";

/** The same every time, so the passkey makes the same secret every time. Changing it would lose what is stored. */
const ASK = new TextEncoder().encode("voila: what is kept on this device");

/** What a passkey hands over besides its signature. The library passes it through without knowing about it. */
interface Extras {
  prf?: { results?: { first?: ArrayBuffer } };
}

/**
 * During Face ID a passkey can also make a secret that nothing else could (WebAuthn calls this PRF). It becomes the key to
 * what Voilà keeps on this device. Not every passkey can, and then nothing is kept.
 */
export const PasskeySecret = {
  ask: <T extends Ceremony>(options: T): T => ({
    ...options,
    extensions: { ...(options.extensions as object | undefined), prf: { eval: { first: ASK } } },
  }),

  /** Takes the secret out of an answer, so that it never goes to the server. */
  take: <T extends { clientExtensionResults: object }>(answer: T): { answer: T; secret: ArrayBuffer | null } => {
    const { prf, ...rest } = answer.clientExtensionResults as Extras;
    return { answer: { ...answer, clientExtensionResults: rest }, secret: prf?.results?.first ?? null };
  },
} as const;
