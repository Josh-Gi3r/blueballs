import { useEffect, useState } from "react";
import { useNarrow } from "./useNarrow";

/** The first `size` items on phones and tablets, everything on desktop.
 * `resetKey` returns to the first batch when a filter or search changes. */
export function useBatch<T>(items: T[], size: number, resetKey = "") {
  const narrow = useNarrow();
  const [limit, setLimit] = useState(size);
  useEffect(() => setLimit(size), [size, resetKey]);
  const shown = narrow ? items.slice(0, limit) : items;
  return {
    shown,
    left: items.length - shown.length,
    more: () => setLimit((now) => now + size * 2),
  };
}

export default function ShowMore({
  left,
  label,
  onMore,
}: {
  left: number;
  label: string;
  onMore: () => void;
}) {
  if (left <= 0) return null;
  return (
    <div className="bb-more">
      <button type="button" onClick={onMore}>
        Show more {label}
      </button>
      <span>{left} more to see</span>
    </div>
  );
}
