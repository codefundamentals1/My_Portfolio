import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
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

// Adapted from Le Thanh's Gradient Menu on 21st.dev.
export default function GradientMenu<T extends string>({ items, selected, onSelect, label }: GradientMenuProps<T>) {
  const scrollerRef = useRef<HTMLUListElement>(null);
  const btnRefs = useRef(new Map<T, HTMLButtonElement>());
  const [edges, setEdges] = useState({ left: false, right: false });

  const updateEdges = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setEdges({
      left: el.scrollLeft > 4,
      right: maxScroll - el.scrollLeft > 4,
    });
  };

  useEffect(() => {
    updateEdges();
    const el = scrollerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(updateEdges);
    observer.observe(el);
    window.addEventListener("resize", updateEdges);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateEdges);
    };
  }, [items.length]);

  useEffect(() => {
    const btn = btnRefs.current.get(selected);
    const list = scrollerRef.current;
    if (!btn || !list) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Scroll only the horizontal menu container, never the page.
    const btnLeft = btn.offsetLeft;
    const btnRight = btnLeft + btn.offsetWidth;
    if (btnLeft < list.scrollLeft + 16) {
      list.scrollTo({ left: Math.max(0, btnLeft - 24), behavior: reduced ? "auto" : "smooth" });
    } else if (btnRight > list.scrollLeft + list.clientWidth - 16) {
      list.scrollTo({ left: btnRight - list.clientWidth + 24, behavior: reduced ? "auto" : "smooth" });
    }
    const timer = window.setTimeout(updateEdges, reduced ? 0 : 280);
    return () => window.clearTimeout(timer);
  }, [selected]);

  const revealButton = (btn: HTMLButtonElement) => {
    const list = scrollerRef.current;
    if (!list) return;
    const btnLeft = btn.offsetLeft;
    const btnRight = btnLeft + btn.offsetWidth;
    if (btnLeft < list.scrollLeft + 12) {
      list.scrollTo({ left: Math.max(0, btnLeft - 20), behavior: "auto" });
    } else if (btnRight > list.scrollLeft + list.clientWidth - 12) {
      list.scrollTo({ left: btnRight - list.clientWidth + 20, behavior: "auto" });
    }
  };

  return (
    <nav
      aria-label={label}
      className="gradient-menu"
      data-fade-left={edges.left}
      data-fade-right={edges.right}
    >
      <ul ref={scrollerRef} onScroll={updateEdges}>
        {items.map(({ id, title, icon, gradientFrom, gradientTo }) => (
          <li key={id} style={{ "--gradient-from": gradientFrom, "--gradient-to": gradientTo } as CSSProperties}>
            <button
              ref={(node) => {
                if (node) btnRefs.current.set(id, node);
                else btnRefs.current.delete(id);
              }}
              type="button"
              aria-label={title}
              aria-pressed={selected === id}
              title={title}
              onFocus={(e) => revealButton(e.currentTarget)}
              onClick={() => onSelect(id)}
            >
              <span className="gradient-menu-fill" aria-hidden="true" />
              <span className="gradient-menu-glow" aria-hidden="true" />
              <span className="gradient-menu-icon" aria-hidden="true">{icon}</span>
              <span className="gradient-menu-title" aria-hidden="true">{title}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
