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
type Provider = "Groq" | "Gemini" | "OpenRouter";
type Model = { name: string; provider: Provider };
const M: Record<string, Model> = {
  big: { name: "GPT-OSS 120B", provider: "Groq" },
  small: { name: "GPT-OSS 20B", provider: "Groq" },
  flash: { name: "Gemini 3.6 Flash", provider: "Gemini" },
  open: { name: "GLM 5.3", provider: "OpenRouter" },
};

function chain(intent: string, policy: Policy): Model[] {
  if (policy === "cheap") return [M.flash, M.small, M.open];
  if (policy === "fast") return [M.small, M.flash, M.open];
  return HARD.has(intent) ? [M.big, M.flash, M.open] : [M.flash, M.big, M.open];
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
        A simplified stand-in that runs in your browser. The real one ranks models by how they have done on your own prompts.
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
              {{ quality: "Best answer", fast: "Fastest", cheap: "Save quota" }[p]}
            </button>
          ))}
        </div>
        {(["Groq", "Gemini", "OpenRouter"] as const).map((p) => (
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
            : `The first choice is down, so the request moves to ${models[picked].name}.`}
      </p>
    </figure>
  );
}
