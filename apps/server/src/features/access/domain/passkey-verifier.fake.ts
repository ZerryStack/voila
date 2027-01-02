import type { Ceremony } from "@voila/types";
import type { Credential } from "#features/access/domain/access.schemas";
import type { PasskeyVerifier } from "#features/access/domain/passkey-verifier.port";

/** Believes any answer except one marked `forged`. */
export class FakePasskeyVerifier implements PasskeyVerifier {
  async startCreate(challenge: string): Promise<Ceremony> {
    return { challenge };
  }
  async finishCreate(answer: Ceremony): Promise<Credential | null> {
    return answer.forged ? null : { credentialId: String(answer.id), publicKey: "key", counter: 0, transports: [] };
  }
  async startUse(challenge: string): Promise<Ceremony> {
    return { challenge };
  }
  async finishUse(answer: Ceremony, _challenge: string, credential: Credential): Promise<number | null> {
    return answer.forged ? null : credential.counter + 1;
  }

  /** What a browser would send back for these options. */
  static answer(options: Ceremony, id = "phone", extra: Ceremony = {}): Ceremony {
    const clientDataJSON = Buffer.from(JSON.stringify({ challenge: options.challenge })).toString("base64url");
    return { id, response: { clientDataJSON }, ...extra };
  }
}
