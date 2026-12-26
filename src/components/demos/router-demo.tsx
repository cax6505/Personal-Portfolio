"use client";

import { useMemo, useState } from "react";

const RULES: [string, RegExp][] = [
  ["code_generation", /\b(code|function|class|bug|debug|refactor|typescript|javascript|python|sql|regex|api|compile|queue|algorithm)\b/i],
  ["translation", /\b(translate|translation|into (hindi|telugu|french|spanish|german|japanese|tamil)|in (hindi|telugu|french|spanish))\b/i],
  ["summarization", /\b(summari[sz]e|summary|tl;?dr|shorten|key points|condense)\b/i],
  ["extraction", /\b(extract|pull out|list all|find every|parse|get the (names|dates|emails|numbers))\b/i],
  ["reasoning", /\b(prove|why|explain|solve|step by step|compare|trade-?offs?|calculate|derive)\b/i],
  ["creative_writing", /\b(poem|story|lyrics|haiku|slogan|novel|character|write a (letter|speech|song))\b/i],
  ["simple_qa", /^(who|what|when|where|which|how (many|much|old|far|tall))\b/i],
];
const HARD = new Set(["code_generation", "reasoning", "creative_writing"]);
type Policy = "quality" | "fast" | "cheap";
type Model = { name: string; provider: "Groq" | "Gemini" | "Ollama" };
const M: Record<string, Model> = {
  big: { name: "Llama 3.3 70B", provider: "Groq" },
  small: { name: "Llama 8B", provider: "Groq" },
  flash: { name: "Flash 2.0", provider: "Gemini" },
  local: { name: "Local model", provider: "Ollama" },
};

function chain(intent: string, policy: Policy): Model[] {
  if (policy === "cheap") return [M.local, M.small, M.flash];
  if (policy === "fast") return [M.small, M.flash, M.local];
  return HARD.has(intent) ? [M.big, M.flash, M.local] : [M.flash, M.big, M.local];
}

const SAMPLES = [
  "Write a lock-free queue in TypeScript",
  "Summarize this meeting in three lines",
  "Translate good morning into Telugu",
  "What is the capital of Karnataka?",
];

export function RouterDemo() {
  const [prompt, setPrompt] = useState(SAMPLES[0]);
  const [policy, setPolicy] = useState<Policy>("quality");
  const [down, setDown] = useState<string[]>([]);
  const intent = useMemo(() => RULES.find(([, r]) => r.test(prompt))?.[0] ?? "general", [prompt]);
  const models = chain(intent, policy);
  const picked = models.findIndex((m) => !down.includes(m.provider));

  return (
    <figure className="demo route-in">
      <h3>Type a prompt and watch it get routed</h3>
      <p className="demo-sub">
        A cut-down version of the rules classifier, running in your browser. The real one falls back to a small model when no rule is confident.
      </p>
      <textarea aria-label="Prompt" rows={2} maxLength={300} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      <div className="demo-row">
        {SAMPLES.slice(1).map((s) => (
          <button className="quiet" key={s} onClick={() => setPrompt(s)}>
            {s}
          </button>
        ))}
      </div>
      <div className="demo-row">
        <div className="seg" role="group" aria-label="Priority">
          {(["quality", "fast", "cheap"] as const).map((p) => (
            <button key={p} aria-pressed={policy === p} onClick={() => setPolicy(p)}>
              {p[0].toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>
        {(["Groq", "Gemini", "Ollama"] as const).map((p) => (
          <label key={p}>
            <input
              type="checkbox"
              checked={!down.includes(p)}
              onChange={() => setDown((d) => (d.includes(p) ? d.filter((x) => x !== p) : [...d, p]))}
            />{" "}
            {p} is up
          </label>
        ))}
      </div>
      <ol className="chain">
        {models.map((m, i) => (
          <li key={m.name} data-s={down.includes(m.provider) ? "down" : i === picked ? "picked" : "standby"}>
            <strong>{m.name}</strong>
            <span>{m.provider}</span>
          </li>
        ))}
      </ol>
      <p className="demo-status" aria-live="polite">
        Read as <strong>{intent}</strong>.{" "}
        {picked < 0
          ? "Every provider is down, so the request fails with a clear error."
          : picked === 0
            ? `${models[0].name} is the first choice and takes it.`
            : `The first choice is down, so the circuit breaker moves the request to ${models[picked].name}.`}
      </p>
    </figure>
  );
}
