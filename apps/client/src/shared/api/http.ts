import { ApiErrorSchema } from "@voila/types";
import { Connection } from "#shared/api/connection";
import { ApiFailure } from "#shared/api/failure";
import type { Method, Request } from "#shared/api/gateway";
import { SessionEnd } from "#shared/api/session-end";

const failureFrom = async (response: Response): Promise<ApiFailure> => {
  const parsed = ApiErrorSchema.safeParse(await response.json().catch(() => null));
  if (parsed.success) return new ApiFailure(parsed.data.code, parsed.data.message);
  if (response.status === 429) return new ApiFailure("rate_limited", "Too many tries. Wait a minute, then try again.");
  return new ApiFailure("failed", "Something went wrong. Try again.");
};

const call = async (method: Method, path: string, body?: unknown): Promise<Response> => {
  const file = body instanceof Blob;
  const type = file ? body.type : "application/json";
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? {} : { "Content-Type": type },
      body: body === undefined ? null : file ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(file ? 60_000 : 15_000),
    });
  } catch {
    Connection.setReachable(false);
    throw new ApiFailure("offline", "You seem to be offline. Try again when you're connected.");
  }
  // Netlify answers for a server that is down with one of these.
  Connection.setReachable(response.status < 500);
  if (!response.ok) {
    const failure = await failureFrom(response);
    if (failure.code === "not_signed_in") SessionEnd.announce();
    throw failure;
  }
  return response;
};

export const request: Request = async <T>(method: Method, path: string, body?: unknown): Promise<T> => {
  const response = await call(method, path, body);
  return (response.status === 204 ? undefined : await response.json()) as T;
};

/** For an answer that is a file, like a photo. */
export const requestFile = async (path: string): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await (await call("GET", path)).arrayBuffer());
