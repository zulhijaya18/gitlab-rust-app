import { openUrl } from "@tauri-apps/plugin-opener";
import DOMPurify from "dompurify";
import { marked } from "marked";
import { useMemo, type MouseEvent } from "react";
import { useSession } from "../api/queries";
import { useOpenIssue } from "../app/openIssue";

interface Props {
  text: string;
  /** URL dasar untuk link relatif, mis. URL web project GitLab. */
  baseUrl?: string;
  /** Hanya format dalam baris (tebal, link, kode), tanpa paragraf. */
  inline?: boolean;
}

/**
 * Markdown GitLab (GFM) dirender jadi HTML yang sudah disanitasi.
 * Referensi issue ("#123", "grup/project#123") dan link ke issue di GitLab yang
 * sama membuka detail issue. Link lain dibuka di browser sistem.
 */
export function Markdown({ text, baseUrl, inline = false }: Props) {
  const openIssue = useOpenIssue();
  // "https://gitlab.com/budi" -> "https://gitlab.com", termasuk GitLab di sub-path.
  const gitlabUrl = useSession().data?.webUrl.replace(/\/[^/]+\/?$/, "");

  const html = useMemo(() => {
    const options = { gfm: true, breaks: true, async: false } as const;
    const clean = DOMPurify.sanitize(inline ? marked.parseInline(text, options) : marked.parse(text, options));
    if (!baseUrl) return clean;
    // Gambar relatif (mis. "/uploads/…") harus mengarah ke GitLab, bukan ke webview lokal.
    const template = document.createElement("template");
    template.innerHTML = clean;
    for (const img of template.content.querySelectorAll("img")) {
      const src = img.getAttribute("src");
      if (src && !/^[a-z]+:/i.test(src)) img.setAttribute("src", resolveUrl(src, baseUrl));
    }
    if (gitlabUrl) linkIssues(template.content, baseUrl, gitlabUrl);
    return template.innerHTML;
  }, [text, baseUrl, gitlabUrl, inline]);

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    const link = (event.target as HTMLElement).closest("a");
    const href = link?.getAttribute("href");
    if (!href) return;
    event.preventDefault();
    if (href.startsWith("#")) return;
    const url = resolveUrl(href, baseUrl);
    const issue = gitlabUrl ? parseIssueUrl(url, gitlabUrl) : null;
    if (issue && openIssue) openIssue(issue.projectPath, issue.iid);
    else openUrl(url);
  }

  const Tag = inline ? "span" : "div";
  return (
    <Tag
      className={inline ? "markdown-inline" : "markdown"}
      onClick={handleClick}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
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

/** "#123" atau "grup/project#123". Grup 1: karakter sebelumnya, 2: path project, 3: nomor. */
const ISSUE_REF = /(^|[^\w&/#.-])(\w[\w.-]*(?:\/[\w.-]+)+)?#(\d+)(?![\w-])/g;

/** Ubah referensi issue di teks menjadi link. Teks di dalam link dan kode dibiarkan. */
function linkIssues(root: DocumentFragment, baseUrl: string, gitlabUrl: string) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (node.data.includes("#") && !node.parentElement?.closest("a, code, pre")) texts.push(node);
  }

  for (const node of texts) {
    const parts: (string | Node)[] = [];
    let end = 0;
    for (const match of node.data.matchAll(ISSUE_REF)) {
      const [whole, before, path, iid] = match;
      const start = match.index + before.length;
      const link = document.createElement("a");
      link.href = `${path ? `${gitlabUrl}/${path}` : baseUrl}/-/issues/${iid}`;
      link.textContent = whole.slice(before.length);
      parts.push(node.data.slice(end, start), link);
      end = match.index + whole.length;
    }
    if (parts.length > 0) node.replaceWith(...parts, node.data.slice(end));
  }
}

/** URL issue di GitLab yang sama -> path project dan nomornya. Selain itu null. */
function parseIssueUrl(url: string, gitlabUrl: string): { projectPath: string; iid: number } | null {
  if (!url.startsWith(`${gitlabUrl}/`)) return null;
  const match = /^([^?#]+)\/-\/(?:issues|work_items)\/(\d+)\/?$/.exec(url.slice(gitlabUrl.length + 1));
  return match ? { projectPath: match[1], iid: Number(match[2]) } : null;
}
