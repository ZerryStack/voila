import { BlobsServer } from "@netlify/blobs/server";

/** Netlify's own stand-in for Blobs, keeping its files in a folder. Returns the variable a function finds it with. */
export const startBlobs = async (directory: string) => {
  const server = new BlobsServer({ directory, logger: () => {} });
  const { port } = await server.start();
  const url = `http://localhost:${port}`;
  const context = { edgeURL: url, uncachedEdgeURL: url, siteID: "local", token: "local" };
  return {
    NETLIFY_BLOBS_CONTEXT: Buffer.from(JSON.stringify(context)).toString("base64"),
    stop: () => server.stop(),
  };
};
