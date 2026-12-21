import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./app/App";
import { TrayApp } from "./features/tray/TrayApp";
import { Providers } from "./app/providers";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/icons.css";
import { initTheme } from "./lib/theme";

initTheme();

/** Mini window menu bar diberi tanda ini oleh Rust (src-tauri/src/tray.rs). */
function isTrayWindow(): boolean {
  return (window as { __GLAB_VIEW__?: string }).__GLAB_VIEW__ === "tray";
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <Providers>{isTrayWindow() ? <TrayApp /> : <App />}</Providers>
  </React.StrictMode>,
);
