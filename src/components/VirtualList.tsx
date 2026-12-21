import { useState, type ReactNode } from "react";

interface Props<T> {
  items: readonly T[];
  /** Tinggi tiap baris dalam px. Semua baris harus sama tinggi. */
  rowHeight: number;
  getKey: (item: T) => string | number;
  renderRow: (item: T) => ReactNode;
  /** Baris ekstra di atas dan bawah area terlihat. */
  overscan?: number;
}

/** Daftar panjang yang hanya me-render baris yang terlihat. */
export function VirtualList<T>({ items, rowHeight, getKey, renderRow, overscan = 6 }: Props<T>) {
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState(600);

  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const end = Math.min(items.length, Math.ceil((scrollTop + viewport) / rowHeight) + overscan);

  return (
    <div
      className="virtual-list"
      ref={(el) => {
        if (el && el.clientHeight !== viewport) setViewport(el.clientHeight);
      }}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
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
