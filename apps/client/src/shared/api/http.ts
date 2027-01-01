import { ApiErrorSchema } from "@voila/types";
import { ApiFailure } from "#shared/api/failure";
import type { Request } from "#shared/api/gateway";
import { SessionEnd } from "#shared/api/session-end";

const failureFrom = async (response: Response): Promise<ApiFailure> => {
  const parsed = ApiErrorSchema.safeParse(await response.json().catch(() => null));
  if (parsed.success) return new ApiFailure(parsed.data.code, parsed.data.message);
  if (response.status === 429) return new ApiFailure("rate_limited", "Too many tries. Wait a minute, then try again.");
  return new ApiFailure("failed", "Something went wrong. Try again.");
};

export const request: Request = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? null : JSON.stringify(body),
    });
  } catch {
    throw new ApiFailure("offline", "You seem to be offline. Try again when you're connected.");
  }
  if (!response.ok) {
    const failure = await failureFrom(response);
    if (failure.code === "not_signed_in") SessionEnd.announce();
    throw failure;
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
};
