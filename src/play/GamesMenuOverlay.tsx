import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { X } from "lucide-react";

export type GameMenuItem<T extends string> = {
  id: T;
  title: string;
  icon: ReactNode;
  gradientFrom: string;
  gradientTo: string;
};

type GamesMenuOverlayProps<T extends string> = {
  open: boolean;
  items: readonly GameMenuItem<T>[];
  selected: T;
  onSelect: (id: T) => void;
  onClose: () => void;
};

export function GamesMenuOverlay<T extends string>({
  open,
  items,
  selected,
  onSelect,
  onClose,
}: GamesMenuOverlayProps<T>) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="games-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="games-overlay-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="games-overlay-panel">
        <div className="games-overlay-top">
          <div className="games-overlay-heading">
            <h2 id="games-overlay-title">All Games</h2>
            <span className="games-overlay-count">{items.length}</span>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="games-overlay-close"
            aria-label="Close games menu"
            onClick={onClose}
          >
            <X size={22} aria-hidden="true" />
          </button>
        </div>

        <ul className="games-overlay-grid" aria-label="Choose a game to open full view">
          {items.map(({ id, title, icon, gradientFrom, gradientTo }) => {
            const active = selected === id;
            return (
              <li
                key={id}
                style={{ "--gradient-from": gradientFrom, "--gradient-to": gradientTo } as CSSProperties}
              >
                <button
                  type="button"
                  className="games-overlay-tile"
                  aria-current={active ? "true" : undefined}
                  aria-label={`Play ${title} in full view`}
                  onClick={() => onSelect(id)}
                >
                  <span className="games-overlay-circle" aria-hidden="true">
                    <span className="games-overlay-fill" />
                    <span className="games-overlay-glow" />
                    <span className="games-overlay-icon">{icon}</span>
                  </span>
                  <span className="games-overlay-name">{title}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
