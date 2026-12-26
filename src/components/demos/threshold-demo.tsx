"use client";

import { useState } from "react";
import counts from "./threshold-counts.json";

const EACH = 2756; // infected cells in the test set, and the same number of healthy ones

/** Missed and false-alarm counts at every cut-off, taken from the project's saved test predictions. */
export function ThresholdDemo() {
  const [cut, setCut] = useState(50);
  const [missed, alarms] = counts[cut - 1];
  const right = ((EACH * 2 - missed - alarms) / (EACH * 2)) * 100;
  const widest = Math.max(...counts.map(([m, a]) => Math.max(m, a)));
  return (
    <figure className="demo">
      <h3>How sure should it be before it says “infected”?</h3>
      <p className="demo-sub">The model gives each cell a probability. Move the cut-off and see both kinds of mistake, counted from its real predictions on 5,512 test cells.</p>
      <label className="slide">
        <span>
          Call it infected above <strong>{(cut / 100).toFixed(2)}</strong>
        </span>
        <input type="range" min={1} max={99} value={cut} onChange={(e) => setCut(+e.target.value)} />
      </label>
      <dl className="bars">
        {[
          ["Infected cells missed", missed],
          ["Healthy cells flagged", alarms],
        ].map(([label, n]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <i style={{ width: `${(+n / widest) * 100}%` }} />
              <span>{n}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="demo-status" aria-live="polite">
        <strong>{right.toFixed(2)}%</strong> right overall.{" "}
        {cut < 25
          ? "A cautious setting: few infections slip through, and more healthy cells need a second look."
          : cut > 75
            ? "A strict setting: few false alarms, but more infections go unnoticed."
            : "Close to the default of 0.50 used for the reported result."}
      </p>
    </figure>
  );
}
