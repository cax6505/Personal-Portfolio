"use client";

import { MORE_WORK } from "@/lib/case-studies";
import { getWorld } from "@/lib/world-bus";

/** The readable twin of the gallery. Pointing at a project lights its frame. */
export function MoreWork({ stop }: { stop: number }) {
  const light = (i: number | null) => getWorld()?.highlight(stop, i);
  return (
    <ul className="kit more" onPointerLeave={() => light(null)}>
      {MORE_WORK.map((p, i) => (
        <li key={p.title} onPointerEnter={(e) => e.pointerType === "mouse" && light(i)} onFocus={() => light(i)} onBlur={() => light(null)}>
          <h3>{p.title}</h3>
          <p className="field">{p.field}</p>
          <p>{p.blurb}</p>
          <p className="links">
            {p.live && (
              <a href={p.live} target="_blank" rel="noopener noreferrer">
                Live<span className="sr"> app for {p.title}</span>
              </a>
            )}
            <a href={p.repo} target="_blank" rel="noopener noreferrer">
              Source<span className="sr"> for {p.title}</span>
            </a>
          </p>
        </li>
      ))}
    </ul>
  );
}
