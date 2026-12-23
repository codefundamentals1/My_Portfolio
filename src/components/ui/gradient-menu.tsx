import type { CSSProperties, ReactNode } from "react";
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
  return (
    <nav aria-label={label} className="gradient-menu">
      <ul>
        {items.map(({ id, title, icon, gradientFrom, gradientTo }) => (
          <li key={id} style={{ "--gradient-from": gradientFrom, "--gradient-to": gradientTo } as CSSProperties}>
            <button type="button" aria-label={title} aria-pressed={selected === id} onClick={() => onSelect(id)}>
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
