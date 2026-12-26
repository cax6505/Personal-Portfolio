"use client";

import { useState } from "react";

const SIZE = 96;
const COLORS = ["#ff9a78", "#ffd166", "#7ad9a7", "#7cc0ff", "#f7a8c4", "#c0a5ff", "#74e0e6", "#ffb35c"];
type Strategy = "Contiguous" | "Linked" | "Indexed";
type Cell = { file: number; index?: boolean } | null;
const NOTES: Record<Strategy, string> = {
  Contiguous: "Each file needs one unbroken run of blocks.",
  Linked: "Any free block will do. Each one points to the next.",
  Indexed: "Any free blocks, plus one index block (marked i) that lists them.",
};

function place(disk: Cell[], file: number, size: number, s: Strategy): Cell[] | null {
  const next = disk.slice();
  if (s === "Contiguous") {
    let run = 0;
    for (let i = 0; i < SIZE; i++) {
      run = next[i] ? 0 : run + 1;
      if (run === size) {
        for (let k = i - size + 1; k <= i; k++) next[k] = { file };
        return next;
      }
    }
    return null;
  }
  const need = size + (s === "Indexed" ? 1 : 0);
  const free = next.flatMap((c, i) => (c ? [] : [i]));
  if (free.length < need) return null;
  for (let k = 0; k < need; k++) {
    const at = free.splice(Math.floor(Math.random() * free.length), 1)[0];
    next[at] = { file, index: s === "Indexed" && k === 0 };
  }
  return next;
}

/** A disk that already has holes in it, so the first thing you try is interesting. */
function seed(s: Strategy): Cell[] {
  let disk: Cell[] = Array(SIZE).fill(null);
  [9, 5, 11, 4, 12, 6, 10, 5, 9, 7, 12].forEach((n, i) => (disk = place(disk, i, n, s) ?? disk));
  return disk.map((c) => (c && [1, 3, 5, 7, 9].includes(c.file) ? null : c));
}

const longestRun = (d: Cell[]) => {
  let best = 0;
  let run = 0;
  for (const c of d) {
    run = c ? 0 : run + 1;
    best = Math.max(best, run);
  }
  return best;
};

export function DiskDemo() {
  const [strategy, setStrategy] = useState<Strategy>("Contiguous");
  const [disk, setDisk] = useState<Cell[]>(() => seed("Contiguous"));
  const [count, setCount] = useState(11);
  const [message, setMessage] = useState("Add a file, or press a coloured block to delete the file it belongs to.");
  const free = disk.filter((c) => !c).length;

  const pick = (s: Strategy) => {
    setStrategy(s);
    setDisk(seed(s));
    setMessage(NOTES[s]);
  };
  const add = (size: number) => {
    const next = place(disk, count, size, strategy);
    if (next) {
      setDisk(next);
      setCount(count + 1);
      setMessage(`Saved a ${size}-block file.`);
    } else if (strategy === "Contiguous" && free >= size) {
      setMessage(`No room for ${size} blocks in a row. ${free} are free, but the longest run is ${longestRun(disk)}. That is external fragmentation.`);
    } else setMessage(`The disk is full: ${free} blocks left.`);
  };

  return (
    <figure className="demo">
      <h3>Fill a disk until it breaks</h3>
      <p className="demo-sub">Ninety-six blocks with a few gaps. Switch strategy and try to fit the same files.</p>
      <div className="demo-row">
        <div className="seg" role="group" aria-label="Allocation strategy">
          {(Object.keys(NOTES) as Strategy[]).map((s) => (
            <button key={s} aria-pressed={s === strategy} onClick={() => pick(s)}>
              {s}
            </button>
          ))}
        </div>
        <button className="quiet" onClick={() => add(4)}>Add a small file</button>
        <button className="quiet" onClick={() => add(10)}>Add a large file</button>
      </div>
      <div className="blocks">
        {disk.map((c, i) => (
          <button
            key={i}
            disabled={!c}
            aria-label={c ? `Delete file ${c.file + 1}` : `Block ${i + 1}, free`}
            style={c ? { background: COLORS[c.file % COLORS.length] } : undefined}
            onClick={() => {
              if (!c) return;
              setDisk(disk.map((x) => (x?.file === c.file ? null : x)));
              setMessage(`Deleted file ${c.file + 1}. Its blocks are free again.`);
            }}
          >
            {c?.index ? "i" : ""}
          </button>
        ))}
      </div>
      <p className="demo-status" aria-live="polite">{message}</p>
    </figure>
  );
}
