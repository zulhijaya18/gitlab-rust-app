import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { screenMemory } from "../lib/screenState";

type Key = string | number;

interface Props<T> {
  items: readonly T[];
  /** Perkiraan tinggi baris dalam px, dipakai sampai baris itu diukur. */
  estimatedRowHeight: number;
  getKey: (item: T) => Key;
  renderRow: (item: T) => ReactNode;
  /** Baris ekstra di atas dan bawah area terlihat. */
  overscan?: number;
  /** Jika diisi, posisi scroll diingat dan dipulihkan saat daftar dibuka lagi. */
  scrollKey?: string;
  /** Baris yang sedang terbuka. Saat berganti, baris ini dijaga tetap terlihat. */
  activeKey?: Key | null;
}

/** Kunci `screenMemory`: baris yang harus digulir ke layar saat daftar dibuka. */
export const REVEAL_KEY = "list.reveal";

/** Daftar panjang yang hanya me-render baris yang terlihat. Tinggi baris mengikuti isinya. */
export function VirtualList<T>({
  items,
  estimatedRowHeight,
  getKey,
  renderRow,
  overscan = 6,
  scrollKey,
  activeKey = null,
}: Props<T>) {
  const saved = scrollKey ? ((screenMemory.get(`scroll:${scrollKey}`) as number | undefined) ?? 0) : 0;
  const [scrollTop, setScrollTop] = useState(saved);
  const [viewport, setViewport] = useState(600);
  const [version, setVersion] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const restored = useRef<string | undefined>(undefined);
  const localHeights = useRef(new Map<Key, number>());
  // Pergeseran akibat baris di atas area terlihat yang ternyata beda tinggi.
  const shift = useRef(0);

  // Tinggi terukur ikut diingat, supaya posisi scroll yang dipulihkan tepat.
  const heights = scrollKey ? rememberedHeights(scrollKey) : localHeights.current;

  // offsets[i] = posisi atas baris i, offsets[items.length] = tinggi total.
  const offsets = [0];
  for (const item of items) {
    offsets.push(offsets[offsets.length - 1] + (heights.get(getKey(item)) ?? estimatedRowHeight));
  }

  const activeIndex = activeKey === null ? -1 : items.findIndex((item) => getKey(item) === activeKey);
  // Nilai render terakhir, dibaca oleh callback setelah render.
  const latest = useRef({ offsets, activeIndex });
  const lastActive = useRef(activeKey);
  useLayoutEffect(() => {
    latest.current = { offsets, activeIndex };
  });

  // Pulihkan scroll sekali per scrollKey, setelah ada baris untuk di-scroll.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || items.length === 0 || restored.current === scrollKey) return;
    restored.current = scrollKey;
    el.scrollTop = saved;
    if (activeKey !== null && screenMemory.get(REVEAL_KEY) === activeKey) {
      screenMemory.set(REVEAL_KEY, null);
      el.scrollTop = offsets[Math.max(0, activeIndex)];
    }
    setScrollTop(el.scrollTop);
  }, [scrollKey, items.length, saved]);

  // List setinggi layar: ukur ulang saat jendela diubah ukurannya.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setViewport(el.clientHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Setelah tinggi baru dipakai, geser scroll supaya baris yang terlihat tidak melompat.
  useLayoutEffect(() => {
    if (ref.current && shift.current !== 0) ref.current.scrollTop += shift.current;
    shift.current = 0;
  }, [version]);

  // Baris baru dibuka: gulir seperlunya supaya isinya terlihat, tanpa menyembunyikan judulnya.
  useEffect(() => {
    if (lastActive.current === activeKey) return;
    lastActive.current = activeKey;
    const frame = requestAnimationFrame(() => {
      const el = ref.current;
      const { offsets: at, activeIndex: index } = latest.current;
      if (!el || index < 0) return;
      const target = Math.min(at[index], Math.max(el.scrollTop, at[index + 1] - el.clientHeight));
      if (target !== el.scrollTop) el.scrollTop = target;
    });
    return () => cancelAnimationFrame(frame);
  }, [activeKey]);

  function onMeasure(key: Key, index: number, height: number) {
    const before = heights.get(key) ?? estimatedRowHeight;
    heights.set(key, height);
    if (height === before) return;
    // Baris lama yang menutup di atas baris yang baru diklik tidak boleh menggesernya.
    const closedAbove = lastActive.current !== activeKey && index < activeIndex;
    if (closedAbove || offsets[index + 1] <= scrollTop) shift.current += height - before;
    setVersion((v) => v + 1);
  }

  let first = 0;
  while (first < items.length && offsets[first + 1] <= scrollTop) first++;
  let last = first;
  while (last < items.length && offsets[last] < scrollTop + viewport) last++;
  const start = Math.max(0, first - overscan);
  const end = Math.min(items.length, last + overscan);

  return (
    <div
      className="virtual-list"
      ref={ref}
      onScroll={(e) => {
        const top = e.currentTarget.scrollTop;
        setScrollTop(top);
        if (scrollKey) screenMemory.set(`scroll:${scrollKey}`, top);
      }}
    >
      <div style={{ height: offsets[items.length], position: "relative" }}>
        {items.slice(start, end).map((item, i) => {
          const key = getKey(item);
          const index = start + i;
          return (
            <MeasuredRow
              key={key}
              top={offsets[index]}
              onMeasure={(height) => onMeasure(key, index, height)}
            >
              {renderRow(item)}
            </MeasuredRow>
          );
        })}
      </div>
    </div>
  );
}

interface RowProps {
  top: number;
  onMeasure: (height: number) => void;
  children: ReactNode;
}

/** Baris yang melaporkan tinggi aslinya saat muncul dan setiap kali berubah. */
function MeasuredRow({ top, onMeasure, children }: RowProps) {
  const ref = useRef<HTMLDivElement>(null);
  const report = useRef(onMeasure);
  const measure = useCallback(() => {
    if (ref.current) report.current(ref.current.offsetHeight);
  }, []);

  // Diukur di setiap render, sebelum tampil, supaya baris yang dibuka tidak sempat menimpa baris lain.
  useLayoutEffect(() => {
    report.current = onMeasure;
    measure();
  });

  useLayoutEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [measure]);

  return (
    <div ref={ref} style={{ position: "absolute", top, left: 0, right: 0 }}>
      {children}
    </div>
  );
}

function rememberedHeights(scrollKey: string): Map<Key, number> {
  const memoryKey = `heights:${scrollKey}`;
  let heights = screenMemory.get(memoryKey) as Map<Key, number> | undefined;
  if (!heights) {
    heights = new Map();
    screenMemory.set(memoryKey, heights);
  }
  return heights;
}
