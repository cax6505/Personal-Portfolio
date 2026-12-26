"use client";

import { useMemo, useState } from "react";

type Zone = { x: [number, number]; y: [number, number]; name: string };
const PHASES: [string, RegExp][] = [
  ["counter-attack", /counter|transition|break(ing|s)?\b/i],
  ["set-piece", /set.?piece|corner|free.?kick|penalt/i],
  ["press-win-trigger", /press|win(s|ning)? (it|the ball) back/i],
  ["zone-entry", /zone.?entr|enter(ing|s)?/i],
  ["build-up", /build.?up|from the back|goal.?kick/i],
];
const ZONES: Zone[] = [
  { name: "own third", x: [0, 3], y: [0, 7] },
  { name: "middle third", x: [4, 7], y: [0, 7] },
  { name: "attacking third", x: [8, 11], y: [0, 7] },
  { name: "left channel", x: [0, 11], y: [0, 1] },
  { name: "central channel", x: [0, 11], y: [2, 5] },
  { name: "right channel", x: [0, 11], y: [6, 7] },
];
const ZONE_RULES = [/own (third|half)|deep/i, /middle third|midfield/i, /attacking third|final third/i, /\bleft\b/i, /cent(re|er|ral)|middle channel/i, /\bright\b/i];
const TEAMS = /\b(Arsenal|Barcelona|Bayern Munich|Chelsea|Inter|Juventus|Liverpool|Manchester City|PSG|Real Madrid)\b/i;
const OUTCOME: [string, RegExp][] = [["Goal", /\bgoals?\b(?!.?kick)|scor/i], ["Saved", /saved?\b/i], ["Offside", /offside/i], ["Incomplete", /incomplete/i]];
const TRIGGER: [string, RegExp][] = [["counterpress", /counter.?press/i], ["turnover", /turnover|interception/i]];

function parse(q: string) {
  const hits = ZONES.filter((_, i) => ZONE_RULES[i].test(q));
  const zone = hits.length
    ? { x: [Math.max(...hits.map((h) => h.x[0])), Math.min(...hits.map((h) => h.x[1]))], y: [Math.max(...hits.map((h) => h.y[0])), Math.min(...hits.map((h) => h.y[1]))], name: hits.map((h) => h.name).join(", ") }
    : null;
  const trigger = TRIGGER.find(([, r]) => r.test(q))?.[0];
  return {
    phase: PHASES.find(([, r]) => r.test(q.replace(/counter.?press\w*/i, "press")))?.[0],
    zone,
    trigger,
    team: q.match(TEAMS)?.[0],
    competition: q.match(/competition (\d+)/i)?.[1],
    outcome: OUTCOME.find(([, r]) => r.test(q))?.[0],
  };
}

const SAMPLES = ["Counter-attacks down the left that end in a goal", "Barcelona build-up from the back", "Pressing that wins the ball in the final third", "Wide progression followed by a cross"];

/** A small rule-based stand-in for the language model that reads questions in HalfSpace. */
export function ParserDemo() {
  const [q, setQ] = useState(SAMPLES[0]);
  const r = useMemo(() => parse(q), [q]);
  const rows: [string, string | undefined][] = [["Phase", r.phase], ["Zone", r.zone?.name], ["Trigger", r.trigger], ["Team", r.team], ["Competition", r.competition], ["Outcome", r.outcome]];
  const set = rows.filter(([, v]) => v).length;
  return (
    <figure className="demo route-in">
      <h3>Ask for a moment in a match</h3>
      <p className="demo-sub">A few rules in your browser stand in for the language model here. The six filters and the 12 by 8 grid are the ones HalfSpace uses.</p>
      <textarea aria-label="Your question" rows={2} maxLength={200} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="demo-row">
        {SAMPLES.slice(1).map((s) => (
          <button className="quiet" key={s} onClick={() => setQ(s)}>
            {s}
          </button>
        ))}
      </div>
      <div className="parsed">
        <dl>
          {rows.map(([k, v]) => (
            <div key={k} data-on={v ? "" : undefined}>
              <dt>{k}</dt>
              <dd>{v ?? "Not mentioned"}</dd>
            </div>
          ))}
        </dl>
        <div className="grid" role="img" aria-label={r.zone ? `The ${r.zone.name} is highlighted on the pitch` : "No zone is highlighted on the pitch"}>
          {Array.from({ length: 96 }, (_, i) => {
            const x = i % 12;
            const y = Math.floor(i / 12);
            const on = r.zone && x >= r.zone.x[0] && x <= r.zone.x[1] && y >= r.zone.y[0] && y <= r.zone.y[1];
            return <i key={i} data-on={on ? "" : undefined} />;
          })}
        </div>
      </div>
      <p className="demo-status" aria-live="polite">
        {set
          ? `${set} ${set === 1 ? "filter" : "filters"} set. The rest stay empty, because the question didn't ask for them.`
          : "No filters set, so the search relies on meaning alone."}
      </p>
    </figure>
  );
}
