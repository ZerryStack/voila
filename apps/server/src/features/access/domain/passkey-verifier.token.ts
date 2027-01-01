import { InjectionToken } from "#di";
import type { PasskeyVerifier } from "#features/access/domain/passkey-verifier";

export const passkeyVerifierToken = new InjectionToken<PasskeyVerifier>("PasskeyVerifier");
