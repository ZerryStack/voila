/** Ports of its own, so a test can never reach the app you are running, or the goals in it. */
export const WEB_PORT = 5199;
export const API_PORT = 8899;
export const ORIGIN = `http://localhost:${WEB_PORT}`;
export const SETUP_CODE = "an-end-to-end-setup-code";

/** True in CI, where the built client is tested rather than the dev server. */
export const BUILT = Boolean(process.env.CI);
