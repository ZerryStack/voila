import {
  type AuthenticationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  type RegistrationResponseJSON,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import type { Ceremony } from "@voila/types";
import { inject } from "#di";
import type { Credential, PasskeyVerifier } from "#features/access/domain";
import { configToken } from "#shared/config";

const config = () => inject(configToken);

const bytes = (challenge: string): Uint8Array<ArrayBuffer> => new Uint8Array(Buffer.from(challenge, "base64url"));

/** The library throws for an answer that doesn't hold up. To us that is a no, not a crash. */
const orNull = async <T>(check: () => Promise<T | null>): Promise<T | null> => {
  try {
    return await check();
  } catch (error) {
    console.warn("A passkey was refused:", error instanceof Error ? error.name : "unknown");
    return null;
  }
};

export class SimpleWebAuthnPasskeyVerifier implements PasskeyVerifier {
  async startCreate(challenge: string, existing: Credential[]): Promise<Ceremony> {
    const isFirst = existing.length === 0;
    const options = await generateRegistrationOptions({
      rpName: "Voilà",
      rpID: config().domain,
      userName: "Voilà",
      userDisplayName: "Voilà",
      challenge: bytes(challenge),
      attestationType: "none",
      excludeCredentials: existing.map(({ credentialId }) => ({ id: credentialId })),
      authenticatorSelection: {
        residentKey: "required",
        userVerification: "required",
        // The first passkey belongs on this device, which is what brings up Face ID. A backup can live anywhere.
        ...(isFirst ? { authenticatorAttachment: "platform" as const } : {}),
      },
    });
    return { ...options };
  }

  finishCreate(answer: Ceremony, challenge: string): Promise<Credential | null> {
    const { origin, domain } = config();
    return orNull(async () => {
      const result = await verifyRegistrationResponse({
        response: answer as unknown as RegistrationResponseJSON,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: domain,
        requireUserVerification: true,
      });
      if (!result.verified) return null;
      const { id, publicKey, counter, transports } = result.registrationInfo.credential;
      return {
        credentialId: id,
        publicKey: Buffer.from(publicKey).toString("base64url"),
        counter,
        transports: transports ?? [],
      };
    });
  }

  async startUse(challenge: string): Promise<Ceremony> {
    // No list of passkeys here: anyone can ask for this, and the phone knows which one it has.
    const options = await generateAuthenticationOptions({
      rpID: config().domain,
      challenge: bytes(challenge),
      userVerification: "required",
    });
    return { ...options };
  }

  finishUse(answer: Ceremony, challenge: string, credential: Credential): Promise<number | null> {
    const { origin, domain } = config();
    return orNull(async () => {
      const result = await verifyAuthenticationResponse({
        response: answer as unknown as AuthenticationResponseJSON,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: domain,
        requireUserVerification: true,
        credential: {
          id: credential.credentialId,
          publicKey: bytes(credential.publicKey),
          counter: credential.counter,
        },
      });
      return result.verified ? result.authenticationInfo.newCounter : null;
    });
  }
}
