import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "./gradient-menu.css";

type GradientMenuItem<T> = {
  id: T;
  title: string;
  icon: ReactNode;
  gradientFrom: string;
  gradientTo: string;
};

type GradientMenuProps<T> = {
  items: readonly GradientMenuItem<T>[];
  selected: T;
  onSelect: (id: T) => void;
  label: string;
};

const MOBILE_QUERY = "(max-width: 760px)";
const DESKTOP_WINDOW = 5;

function useIsMobile() {
  const [mobile, setMobile] = useState(() =>
    typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches,
  );

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const sync = () => setMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return mobile;
}

// Adapted from Le Thanh's Gradient Menu on 21st.dev, with desktop paging & mobile center-snap slider.
export default function GradientMenu<T extends string>({ items, selected, onSelect, label }: GradientMenuProps<T>) {
  const isMobile = useIsMobile();
  const listRef = useRef<HTMLUListElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const scrollRafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const ignoreScrollUntilRef = useRef(0);

  const selectedIndex = Math.max(0, items.findIndex((item) => item.id === selected));
  const [centeredId, setCenteredId] = useState<T>(selected);

  // Desktop 5-item window paging state
  const maxStart = Math.max(0, items.length - DESKTOP_WINDOW);
  const [startIndex, setStartIndex] = useState(0);

  useEffect(() => {
    setCenteredId(selected);
  }, [selected]);

  // Keep selected game inside the desktop 5-item window.
  useEffect(() => {
    if (isMobile) return;
    setStartIndex((current) => {
      const clamped = Math.min(current, maxStart);
      if (selectedIndex < clamped) return Math.min(selectedIndex, maxStart);
      if (selectedIndex >= clamped + DESKTOP_WINDOW) return Math.min(Math.max(0, selectedIndex - DESKTOP_WINDOW + 1), maxStart);
      return clamped;
    });
  }, [isMobile, selectedIndex, maxStart]);

  const scrollToIndex = useCallback((index: number, behavior: ScrollBehavior = "smooth") => {
    const list = listRef.current;
    const node = itemRefs.current[index];
    if (!list || !node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const targetLeft = node.offsetLeft - (list.clientWidth - node.offsetWidth) / 2;
    ignoreScrollUntilRef.current = performance.now() + (reduced || behavior === "auto" ? 80 : 380);
    list.scrollTo({ left: Math.max(0, targetLeft), behavior: reduced ? "auto" : behavior });
  }, []);

  // Center the selected item on mobile mount, selection changes, or breakpoint switches.
  useEffect(() => {
    if (!isMobile) return;
    const frame = window.requestAnimationFrame(() => {
      scrollToIndex(selectedIndex, "auto");
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isMobile, selectedIndex, scrollToIndex]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) window.cancelAnimationFrame(scrollRafRef.current);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    };
  }, []);

  const findCenteredIndex = useCallback(() => {
    const list = listRef.current;
    if (!list) return selectedIndex;
    const center = list.scrollLeft + list.clientWidth / 2;
    let bestIdx = selectedIndex;
    let bestDist = Infinity;
    itemRefs.current.forEach((node, idx) => {
      if (!node) return;
      const itemCenter = node.offsetLeft + node.offsetWidth / 2;
      const dist = Math.abs(itemCenter - center);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }, [selectedIndex]);

  const handleMobileScroll = () => {
    if (!isMobile) return;
    if (scrollRafRef.current !== null) window.cancelAnimationFrame(scrollRafRef.current);
    scrollRafRef.current = window.requestAnimationFrame(() => {
      const idx = findCenteredIndex();
      const item = items[idx];
      if (item) setCenteredId(item.id);
    });

    if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(() => {
      if (performance.now() < ignoreScrollUntilRef.current) return;
      const idx = findCenteredIndex();
      const item = items[idx];
      if (item && item.id !== selected) {
        setCenteredId(item.id);
        onSelect(item.id);
      }
    }, 180);
  };

  const handlePrev = () => {
    if (isMobile) {
      const prevIdx = Math.max(0, selectedIndex - 1);
      const item = items[prevIdx];
      if (!item || prevIdx === selectedIndex) return;
      setCenteredId(item.id);
      scrollToIndex(prevIdx, "smooth");
      onSelect(item.id);
      return;
    }
    setStartIndex((i) => Math.max(0, i - DESKTOP_WINDOW));
  };

  const handleNext = () => {
    if (isMobile) {
      const nextIdx = Math.min(items.length - 1, selectedIndex + 1);
      const item = items[nextIdx];
      if (!item || nextIdx === selectedIndex) return;
      setCenteredId(item.id);
      scrollToIndex(nextIdx, "smooth");
      onSelect(item.id);
      return;
    }
    setStartIndex((i) => Math.min(maxStart, i + DESKTOP_WINDOW));
  };

  const safeStart = Math.min(startIndex, maxStart);
  const visibleItems = isMobile ? items : items.slice(safeStart, safeStart + DESKTOP_WINDOW);
  const activeVisualId = isMobile ? centeredId : selected;
  const canPrev = isMobile ? selectedIndex > 0 : safeStart > 0;
  const canNext = isMobile ? selectedIndex < items.length - 1 : safeStart < maxStart;

  return (
    <nav aria-label={label} className="gradient-menu" data-mobile-slider={isMobile}>
      <button
        type="button"
        className="gradient-menu-arrow"
        aria-label="Previous games"
        disabled={!canPrev}
        onClick={handlePrev}
      >
        <ChevronLeft size={16} aria-hidden="true" />
      </button>

      <ul ref={listRef} onScroll={handleMobileScroll}>
        {visibleItems.map(({ id, title, icon, gradientFrom, gradientTo }, index) => (
          <li
            key={id}
            ref={(node) => {
              itemRefs.current[index] = node;
            }}
            style={{ "--gradient-from": gradientFrom, "--gradient-to": gradientTo } as CSSProperties}
          >
            <button
              type="button"
              className="gradient-menu-pill"
              aria-label={title}
              aria-pressed={activeVisualId === id}
              title={title}
              onClick={() => {
                if (isMobile) {
                  setCenteredId(id);
                  scrollToIndex(index, "smooth");
                }
                if (id !== selected) onSelect(id);
              }}
            >
              <span className="gradient-menu-fill" aria-hidden="true" />
              <span className="gradient-menu-glow" aria-hidden="true" />
              <span className="gradient-menu-icon" aria-hidden="true">{icon}</span>
              <span className="gradient-menu-title" aria-hidden="true">{title}</span>
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        className="gradient-menu-arrow"
        aria-label="Next games"
        disabled={!canNext}
        onClick={handleNext}
      >
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}
