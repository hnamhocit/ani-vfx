"use client";

import { useState } from "react";

interface PersonAvatarProps {
  name: string;
  src?: string | null;
  className?: string;
}

export function PersonAvatar({
  name,
  src,
  className = "size-12 sm:size-14",
}: PersonAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toLocaleUpperCase() || "?";

  if (src && failedSrc !== src) {
    return (
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(src)}
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-white/[0.045] font-semibold text-zinc-500 ${className}`}
    >
      {initials}
    </span>
  );
}
