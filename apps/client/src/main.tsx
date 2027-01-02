import "#styles/app.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "#app/App";

// The dev server has no worker: it would keep showing yesterday's code.
const canWorkOffline = import.meta.env.PROD && "serviceWorker" in navigator;
if (canWorkOffline) void navigator.serviceWorker.register("/sw.js");

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root.");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
