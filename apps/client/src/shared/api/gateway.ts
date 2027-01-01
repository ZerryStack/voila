export type Method = "GET" | "POST" | "PUT" | "DELETE";

/** How data and commands reach the server. A Blob is sent as it is, and anything else as JSON. Tests and Storybook hand in their own. */
export type Request = <T>(method: Method, path: string, body?: unknown) => Promise<T>;
