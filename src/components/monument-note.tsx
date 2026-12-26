"use client";

import { useEffect, useState } from "react";
import { actOn, onStatus } from "@/lib/world-bus";

/** Explains what the 3D object is showing and lets you run it without a mouse. */
export function MonumentNote({ stop, hint, action }: { stop: number; hint: string; action: string }) {
  const [text, setText] = useState(hint);
  useEffect(() => onStatus(stop, setText), [stop]);
  return (
    <div className="note">
      <p aria-live="polite" key={text}>
        {text}
      </p>
      <button className="press" onClick={() => actOn(stop)}>
        {action}
      </button>
    </div>
  );
}
