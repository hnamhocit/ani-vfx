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
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toLocaleUpperCase() || "?";

  if (src) {
    return (
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        className={`shrink-0 object-cover ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center bg-white/[0.045] font-semibold text-zinc-500 ${className}`}
    >
      {initials}
    </span>
  );
}
