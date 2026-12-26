"use client";

import { useMemo, useState } from "react";
import { rng } from "@/world/noise";

const N = 1000;
const CONTACT = 100;
type Mode = "never" | "random" | "model";

/** 1,000 customers, 30 of whom come back. The model's column uses the measured 1.57x lift at the top 10%. */
export function LiftDemo() {
  const [mode, setMode] = useState<Mode>("never");
  const { returns, picks } = useMemo(() => {
    const r = rng(2026);
    const order = Array.from({ length: N }, (_, i) => i);
    for (let i = N - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const back = order.slice(0, 30);
    const rest = order.slice(30);
    const choose = (hits: number) => new Set([...back.slice(0, hits), ...rest.slice(0, CONTACT - hits)]);
    return { returns: new Set(back), picks: { never: new Set<number>(), random: choose(3), model: choose(5) } };
  }, []);
  const chosen = picks[mode];
  const text = {
    never: <><strong>97% accurate, and useless.</strong> Predicting that nobody returns is right 970 times in 1,000 and finds no one.</>,
    random: <><strong>About 3 found in 100 contacts.</strong> Picking at random lands on the base rate.</>,
    model: <><strong>About 5 found in 100 contacts.</strong> That is the 1.57× lift: a real edge, still a hard problem.</>,
  }[mode];

  return (
    <figure className="demo">
      <h3>One thousand customers, thirty come back</h3>
      <p className="demo-sub">Choose a strategy for contacting 100 of them.</p>
      <div className="demo-row">
        <div className="seg" role="group" aria-label="Strategy">
          <button aria-pressed={mode === "never"} onClick={() => setMode("never")}>Predict nobody</button>
          <button aria-pressed={mode === "random"} onClick={() => setMode("random")}>Pick at random</button>
          <button aria-pressed={mode === "model"} onClick={() => setMode("model")}>Use the model</button>
        </div>
      </div>
      <div className="crowd" aria-hidden="true">
        {Array.from({ length: N }, (_, i) => (
          <i key={i} data-r={returns.has(i) || undefined} data-c={chosen.has(i) || undefined} />
        ))}
      </div>
      <p className="key" aria-hidden="true">
        <span><i style={{ boxShadow: "inset 0 0 0 1.5px var(--sheet-accent)" }} />Will come back</span>
        <span><i style={{ background: "color-mix(in srgb, var(--sheet-ink) 58%, transparent)" }} />Contacted</span>
        <span><i style={{ background: "var(--sheet-accent)" }} />Contacted and came back</span>
      </p>
      <p className="demo-status" aria-live="polite">{text}</p>
    </figure>
  );
}
