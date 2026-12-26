"use client";

import { useState } from "react";
import { CONTACT_DATA } from "@/lib/portfolio-data";
import { getWorld } from "@/lib/world-bus";

const LIMIT = 500;

export function ContactForm() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  const set = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    try {
      const res = await fetch(CONTACT_DATA.formEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || `That didn't send. Please email ${CONTACT_DATA.email} instead.`);
      setStatus("sent");
      getWorld()?.sail();
    } catch (err) {
      setError(err instanceof TypeError ? "No connection. Check your network and try again." : (err as Error).message);
      setStatus("error");
    }
  };

  if (status === "sent") {
    return (
      <div className="form sent" role="status">
        <p>Your message is on its way across the lake. I&apos;ll reply to {form.email}.</p>
      </div>
    );
  }
  return (
    <form className="form" onSubmit={submit}>
      <label>
        Name
        <input name="name" autoComplete="name" required maxLength={100} value={form.name} onChange={set} />
      </label>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={set} />
      </label>
      <label>
        <span className="label-row">
          Message
          {form.message.length > LIMIT - 100 && <small>{LIMIT - form.message.length} left</small>}
        </span>
        <textarea name="message" required maxLength={LIMIT} rows={4} value={form.message} onChange={set} />
      </label>
      {status === "error" && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="press" disabled={status === "sending"}>
        {status === "sending" ? "Sending" : "Send message"}
      </button>
    </form>
  );
}
