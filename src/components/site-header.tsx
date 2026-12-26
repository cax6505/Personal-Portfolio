"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { STOPS } from "@/lib/stops";

const LINKS = [
  { href: "/#draftforge", label: "Work" },
  { href: "/#toolkit", label: "Toolkit" },
  { href: "/#about", label: "About" },
  { href: "/resume", label: "Résumé" },
  { href: "/#contact", label: "Contact" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    document.documentElement.dataset.menu = "open";
    return () => {
      window.removeEventListener("keydown", esc);
      delete document.documentElement.dataset.menu;
    };
  }, [open]);

  return (
    <header className="header">
      <Link href="/#top" className="header-name" onClick={() => setOpen(false)}>
        Charan Adithya
      </Link>
      <nav className="header-links" aria-label="Main">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href}>
            {l.label}
          </Link>
        ))}
      </nav>
      <button className="header-menu" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Menu"}
      </button>
      <div id="menu" className="menu" hidden={!open} data-solid>
        <nav aria-label="Menu">
          {STOPS.slice(1).map((s) => (
            <Link key={s.id} href={`/#${s.id}`} onClick={() => setOpen(false)}>
              {s.label}
            </Link>
          ))}
          <Link href="/resume" onClick={() => setOpen(false)}>
            Résumé
          </Link>
        </nav>
      </div>
    </header>
  );
}

/** One mark per stop. Only on the home page, where there is somewhere to go. */
export function StopRail() {
  const path = usePathname();
  const [now, setNow] = useState(0);
  useEffect(() => {
    const f = (e: Event) => setNow((e as CustomEvent<number>).detail);
    window.addEventListener("stop:change", f);
    return () => window.removeEventListener("stop:change", f);
  }, []);
  if (path !== "/") return null;
  return (
    <nav className="rail" aria-label="Sections">
      {STOPS.map((s, i) => (
        <Link key={s.id} href={`/#${s.id}`} aria-current={i === now ? "true" : undefined}>
          <span>{s.label}</span>
        </Link>
      ))}
    </nav>
  );
}
