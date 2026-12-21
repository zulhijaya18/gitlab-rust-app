import { openUrl } from "@tauri-apps/plugin-opener";
import DOMPurify from "dompurify";
import { marked } from "marked";
import { useMemo, type MouseEvent } from "react";

interface Props {
  text: string;
  /** URL dasar untuk link relatif, mis. URL web project GitLab. */
  baseUrl?: string;
}

/**
 * Markdown GitLab (GFM) dirender jadi HTML yang sudah disanitasi.
 * Link dibuka di browser sistem, bukan di dalam jendela aplikasi.
 */
export function Markdown({ text, baseUrl }: Props) {
  const html = useMemo(() => {
    const clean = DOMPurify.sanitize(marked.parse(text, { gfm: true, breaks: true, async: false }));
    if (!baseUrl) return clean;
    // Gambar relatif (mis. "/uploads/…") harus mengarah ke GitLab, bukan ke webview lokal.
    const template = document.createElement("template");
    template.innerHTML = clean;
    for (const img of template.content.querySelectorAll("img")) {
      const src = img.getAttribute("src");
      if (src && !/^[a-z]+:/i.test(src)) img.setAttribute("src", resolveUrl(src, baseUrl));
    }
    return template.innerHTML;
  }, [text, baseUrl]);

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    const link = (event.target as HTMLElement).closest("a");
    const href = link?.getAttribute("href");
    if (!href) return;
    event.preventDefault();
    if (href.startsWith("#")) return;
    openUrl(resolveUrl(href, baseUrl));
  }

  return <div className="markdown" onClick={handleClick} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** "/uploads/x.png" atau "../x" -> URL penuh terhadap project. */
function resolveUrl(href: string, baseUrl?: string): string {
  try {
    if (baseUrl && href.startsWith("/uploads/")) return `${baseUrl}${href}`;
    return new URL(href, baseUrl ? `${baseUrl}/` : undefined).toString();
  } catch {
    return href;
  }
}
