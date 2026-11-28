import { useState } from "react";
import { memberBg } from "@/lib/format";

/**
 * A member's photo, or their initials on their group colour when they
 * haven't uploaded one yet.
 */
export function MemberAvatar({
  name,
  avatar,
  color,
  size = 28,
  className = "",
}: {
  name?: string | null | undefined;
  avatar?: string | null | undefined;
  color?: number | undefined;
  size?: number | undefined;
  className?: string | undefined;
}) {
  const [broken, setBroken] = useState(false);
  const box = { width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.42)) };
  const initials =
    (name ?? "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?";

  if (avatar && !broken) {
    return (
      <img
        src={avatar}
        alt=""
        aria-hidden="true"
        onError={() => setBroken(true)}
        style={box}
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={box}
      className={`grid shrink-0 place-items-center rounded-full font-bold text-chalk ${memberBg(color)} ${className}`}
    >
      {initials}
    </span>
  );
}
