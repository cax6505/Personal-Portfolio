"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CASE_STUDIES, MORE_WORK } from "@/lib/case-studies";
import { CONTACT_DATA } from "@/lib/portfolio-data";
import { STOPS } from "@/lib/stops";

export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  const go = (f: () => void) => () => {
    setOpen(false);
    f();
  };
  const visit = (url: string) => window.open(url, "_blank", "noopener,noreferrer");

  return (
    <Command.Dialog open={open} onOpenChange={setOpen} label="Go to" filter={(value, search) => (value.toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0)} className="cmd" overlayClassName="cmd-overlay" contentClassName="cmd-content">
      <Command.Input placeholder="Where to?" />
      <Command.List>
        <Command.Empty>Nothing by that name.</Command.Empty>
        <Command.Group heading="On the home page">
          {STOPS.map((s) => (
            <Command.Item key={s.id} value={`go ${s.label}`} onSelect={go(() => router.push(`/#${s.id}`))}>
              {s.label}
            </Command.Item>
          ))}
        </Command.Group>
        <Command.Group heading="Case studies">
          {CASE_STUDIES.map((c) => (
            <Command.Item key={c.slug} value={`case study ${c.title} ${c.field}${c.field.startsWith("Natural") ? " nlp" : c.field.startsWith("Computer") ? " cv" : ""}`} onSelect={go(() => router.push(`/projects/${c.slug}`))}>
              {c.title}
            </Command.Item>
          ))}
        </Command.Group>
        <Command.Group heading="More work on GitHub">
          {MORE_WORK.map((p) => (
            <Command.Item key={p.title} value={`${p.title} ${p.field}`} onSelect={go(() => visit(p.repo))}>
              {p.title}
            </Command.Item>
          ))}
        </Command.Group>
        <Command.Group heading="Elsewhere">
          <Command.Item value="resume curriculum vitae" onSelect={go(() => router.push("/resume"))}>Résumé</Command.Item>
          <Command.Item value="github" onSelect={go(() => visit(CONTACT_DATA.socials.github))}>GitHub</Command.Item>
          <Command.Item value="linkedin" onSelect={go(() => visit(CONTACT_DATA.socials.linkedin))}>LinkedIn</Command.Item>
          <Command.Item value="copy email" onSelect={go(() => void navigator.clipboard.writeText(CONTACT_DATA.email))}>Copy email address</Command.Item>
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
