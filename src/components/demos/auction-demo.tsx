"use client";

import { useEffect, useRef, useState } from "react";

const NAMES = ["Mumbai", "Chennai", "Bengaluru", "Kolkata", "Delhi", "Punjab", "Rajasthan", "Hyderabad", "Lucknow", "Gujarat"];
type State = "idle" | "won" | "lost" | "broken";

/** Official IPL ladder, in lakh. */
const step = (price: number) => (price < 200 ? 10 : price < 500 ? 25 : 50);
const money = (lakh: number) => (lakh >= 100 ? `₹${(lakh / 100).toFixed(2)} Cr` : `₹${lakh} L`);

export function AuctionDemo() {
  const [locked, setLocked] = useState(true);
  const [price, setPrice] = useState(180);
  const [states, setStates] = useState<State[]>(NAMES.map(() => "idle"));
  const [order, setOrder] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const run = () => {
    // Every manager read the same price, so every request carries the same bid.
    const seen = price;
    const bid = seen + step(seen);
    const arrival = NAMES.map((_, i) => i).sort(() => Math.random() - 0.5);
    let row = seen;
    const result: State[] = NAMES.map(() => "idle");
    setStates(result.slice());
    setOrder(arrival);
    setBusy(true);
    arrival.forEach((who, n) => {
      timers.current.push(
        setTimeout(() => {
          if (locked) {
            // SELECT ... FOR UPDATE: re-read the row while holding it
            const ok = bid >= row + step(row);
            if (ok) row = bid;
            result[who] = ok ? "won" : "lost";
          } else {
            // Check and write use the stale price, so every one of them passes
            result[who] = "broken";
            row = bid;
          }
          setStates(result.slice());
          setPrice(row);
          if (n === arrival.length - 1) setBusy(false);
        }, 130 * (n + 1)),
      );
    });
  };

  const done = !busy && order.length > 0;
  return (
    <figure className="demo">
      <h3>Ten managers, one player, same instant</h3>
      <p className="demo-sub">Everyone sees {money(price)} and bids one step higher. Try it with the row lock, then without.</p>
      <div className="demo-row">
        <button className="press" onClick={run} disabled={busy}>
          Everyone bids
        </button>
        <div className="seg" role="group" aria-label="Database behaviour">
          <button aria-pressed={locked} disabled={busy} onClick={() => setLocked(true)}>With row lock</button>
          <button aria-pressed={!locked} disabled={busy} onClick={() => setLocked(false)}>Without</button>
        </div>
      </div>
      <ol className="bids">
        {NAMES.map((n, i) => (
          <li key={n} data-s={states[i]}>
            <strong>{n}</strong>
            {{ idle: "Ready", won: "Bid accepted", lost: "Outbid, try again", broken: "Charged" }[states[i]]}
          </li>
        ))}
      </ol>
      <p className="demo-status" aria-live="polite">
        {done &&
          (states.includes("broken") ? (
            <>
              <strong>Ten managers were charged for one player.</strong> Each request checked a price that was already out of date.
            </>
          ) : (
            <>
              <strong>{NAMES[order[0]]} got there first.</strong> The other nine waited for the lock, saw the new price and were turned down cleanly.
            </>
          ))}
      </p>
    </figure>
  );
}
