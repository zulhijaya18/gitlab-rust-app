import { getVersion } from "@tauri-apps/api/app";
import { useEffect, useState } from "react";

/** Versi app dari `tauri.conf.json`. Build dev diberi tanda "dev". */
export function AppVersion() {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    getVersion().then(setVersion, () => setVersion(null));
  }, []);

  if (!version) return null;
  return (
    <p className="app-version mono" title={`glab-rust v${version}`}>
      v{version}
      {import.meta.env.DEV ? " · dev" : ""}
    </p>
  );
}
