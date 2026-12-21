import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { screenMemory } from "../lib/screenState";

interface Props<T> {
  items: readonly T[];
  /** Tinggi tiap baris dalam px. Semua baris harus sama tinggi. */
  rowHeight: number;
  getKey: (item: T) => string | number;
  renderRow: (item: T) => ReactNode;
  /** Baris ekstra di atas dan bawah area terlihat. */
  overscan?: number;
  /** Jika diisi, posisi scroll diingat dan dipulihkan saat daftar dibuka lagi. */
  scrollKey?: string;
}

/** Daftar panjang yang hanya me-render baris yang terlihat. */
export function VirtualList<T>({ items, rowHeight, getKey, renderRow, overscan = 6, scrollKey }: Props<T>) {
  const saved = scrollKey ? ((screenMemory.get(`scroll:${scrollKey}`) as number | undefined) ?? 0) : 0;
  const [scrollTop, setScrollTop] = useState(saved);
  const [viewport, setViewport] = useState(600);
  const ref = useRef<HTMLDivElement>(null);
  const restored = useRef<string | undefined>(undefined);

  // Pulihkan scroll sekali per scrollKey, setelah ada baris untuk di-scroll.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || items.length === 0 || restored.current === scrollKey) return;
    restored.current = scrollKey;
    el.scrollTop = saved;
    setScrollTop(el.scrollTop);
  }, [scrollKey, items.length, saved]);

  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const end = Math.min(items.length, Math.ceil((scrollTop + viewport) / rowHeight) + overscan);

  return (
    <div
      className="virtual-list"
      ref={(el) => {
        ref.current = el;
        if (el && el.clientHeight !== viewport) setViewport(el.clientHeight);
      }}
      onScroll={(e) => {
        const top = e.currentTarget.scrollTop;
        setScrollTop(top);
        if (scrollKey) screenMemory.set(`scroll:${scrollKey}`, top);
      }}
    >
      <div style={{ height: items.length * rowHeight, position: "relative" }}>
        {items.slice(start, end).map((item, i) => (
          <div
            key={getKey(item)}
            style={{ position: "absolute", top: (start + i) * rowHeight, height: rowHeight, left: 0, right: 0 }}
          >
            {renderRow(item)}
          </div>
        ))}
      </div>
    </div>
  );
}
