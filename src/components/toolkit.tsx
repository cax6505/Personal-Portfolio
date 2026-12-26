"use client";

import { useState } from "react";
import { SKILLS_DATA } from "@/lib/portfolio-data";
import { stopIndex } from "@/lib/stops";
import { getWorld } from "@/lib/world-bus";

/** The readable twin of the lanterns. Pointing at a group lights that group on the lake. */
export function Toolkit() {
  const [pinned, setPinned] = useState<number | null>(null);
  const light = (g: number | null) => getWorld()?.highlight(stopIndex("toolkit"), g);
  return (
    <ul className="kit" onPointerLeave={() => light(pinned)}>
      {SKILLS_DATA.map((g, i) => (
        <li key={g.category}>
          <button
            aria-pressed={pinned === i}
            onPointerEnter={(e) => e.pointerType === "mouse" && light(i)}
            onFocus={() => light(i)}
            onBlur={() => light(pinned)}
            onClick={() => {
              const next = pinned === i ? null : i;
              setPinned(next);
              light(next);
            }}
          >
            <strong>{g.category}</strong>
            <span>{g.items.join(", ")}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
