"use client";

import { cn } from "@/lib/utils";

interface UniqueLoadingProps {
  variant?: "morph";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const containerSizes = {
  sm: "size-16",
  md: "size-24",
  lg: "size-32",
};

export default function UniqueLoading({
  variant = "morph",
  size = "md",
  className,
}: UniqueLoadingProps) {
  if (variant !== "morph") return null;

  return (
    <div className={cn("relative", containerSizes[size], className)} aria-hidden="true">
      <div className="absolute inset-0 grid place-items-center">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="morph-loading-shape absolute size-4 bg-current"
            style={{ animation: `morph-${i} 2s ease-in-out ${i * 0.2}s infinite` }}
          />
        ))}
      </div>
    </div>
  );
}
