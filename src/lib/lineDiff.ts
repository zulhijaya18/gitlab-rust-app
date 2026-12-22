// Perbandingan teks per baris (LCS), untuk menampilkan perubahan draf.

export interface DiffRow {
  kind: "same" | "add" | "del";
  text: string;
}

const split = (text: string) => (text === "" ? [] : text.replace(/\r\n/g, "\n").split("\n"));

export function diffLines(before: string, after: string): DiffRow[] {
  const a = split(before);
  const b = split(after);

  // lengths[i][j]: panjang baris yang sama dari a[i..] dan b[j..].
  const lengths = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i][j] = a[i] === b[j] ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }

  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      rows.push({ kind: "same", text: a[i++] });
      j++;
    } else if (i < a.length && (j === b.length || lengths[i + 1][j] >= lengths[i][j + 1])) {
      rows.push({ kind: "del", text: a[i++] });
    } else {
      rows.push({ kind: "add", text: b[j++] });
    }
  }
  return rows;
}
