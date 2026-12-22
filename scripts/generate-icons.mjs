// Generate icon animasi dari folder `icons-in-motion/` (Lucide + CSS animasi).
//
// Output:
//   src/components/icons/iconData.ts  bentuk SVG tiap icon
//   src/styles/icons.css              animasi, jalan saat induk `.anim-hover` di-hover
//
// Tambah icon: masukkan namanya ke NAMES, lalu jalankan `pnpm icons`.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const NAMES = ["git-pull-request", "workflow", "circle-exclamation-point", "log-out", "sun", "moon", "chevrons-up-down", "check", "refresh-cw", "star", "chevron-left", "sparkles", "external-link", "terminal"];

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = join(root, "icons-in-motion");
const data = JSON.parse(readFileSync(join(sourceDir, "data.json"), "utf8"));
const html = readFileSync(join(sourceDir, "index.html"), "utf8");

// genAnim di index.html mengubah spec [nama, kata kerja, ...] menjadi CSS animasi.
const start = html.indexOf("const genAnim =");
const end = html.indexOf("\n};\n", start) + 3;
if (start < 0 || end < 3) throw new Error("genAnim tidak ditemukan di icons-in-motion/index.html");
const genAnim = new Function(`${html.slice(start, end)}\nreturn genAnim;`)();

const anims = Object.fromEntries(
  [...data.hand, ...data.spec.map(genAnim)].filter((a) => data.icons[a[0]]).map((a) => [a[0], a]),
);

// Sama seperti index.html: tiap elemen dapat class e1, e2, … dan pathLength="1".
const elements = (name) =>
  data.icons[name].map((el, i) => el.replace(/^<(\w+)/, `<$1 class="e${i + 1}" pathLength="1"`)).join("");

const css = (name) => {
  const scope = `:is(.anim-hover:hover, .anim-hover:focus-visible) .a-${name}`;
  return anims[name][2].replace(/@(?=[ >])/g, scope).replace(/%(?=[a-z])/g, `lc-${name}-`);
};

for (const name of NAMES) {
  if (!data.icons[name] || !anims[name]) throw new Error(`Icon tidak ada: ${name}`);
}

const header = `// File hasil generate dari icons-in-motion (Lucide v${data.ver}, ISC). Jangan diedit.\n// Ubah daftar icon di scripts/generate-icons.mjs, lalu jalankan \`pnpm icons\`.\n`;

writeFileSync(
  join(root, "src/components/icons/iconData.ts"),
  `${header}\nexport const ICONS = {\n${NAMES.map((n) => `  ${JSON.stringify(n)}: ${JSON.stringify(elements(n))},`).join("\n")}\n} as const;\n\nexport type IconName = keyof typeof ICONS;\n`,
);

writeFileSync(
  join(root, "src/styles/icons.css"),
  `/* ${header.trim().split("\n").map((l) => l.replace(/^\/\/ ?/, "")).join(" ")} */\n\n` +
    `.icon * { transform-box: view-box; }\n\n` +
    NAMES.map((n) => `/* ${n}: ${anims[n][1]} */\n${css(n)}`).join("\n\n") +
    `\n\n@media (prefers-reduced-motion: reduce) {\n  .icon * { animation: none !important; }\n}\n`,
);

console.log(`Generated ${NAMES.length} icons: ${NAMES.join(", ")}`);
