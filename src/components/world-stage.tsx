"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CASE_STUDIES } from "@/lib/case-studies";
import { SKILLS_DATA } from "@/lib/portfolio-data";
import { STOPS, stopIndex } from "@/lib/stops";
import { actOn, publishWorld } from "@/lib/world-bus";
import type { World } from "@/world/engine";

const INTERACTIVE = "a,button,input,textarea,select,label,[role=dialog],[data-solid]";
/** Waits for something, but never so long that the loader gets stuck. */
const atMost = (p: Promise<unknown>, ms: number) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Owns the canvas. It lives in the root layout so the scene survives navigation:
 * opening a case study moves the camera instead of loading a new page.
 */
export function WorldStage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const path = usePathname();
  const pathRef = useRef(path);
  const viaHistory = useRef(false);
  const [state, setState] = useState<"loading" | "ready" | "off">("loading");

  // Scroll position -> where we are
  useEffect(() => {
    const f = () => {
      viaHistory.current = true;
      // The router ignores history entries it didn't make, such as a hash typed by hand. Going back
      // to one from another page would change the address and nothing else, so load it properly.
      if (!history.state && location.pathname !== pathRef.current) location.reload();
    };
    window.addEventListener("popstate", f);
    return () => window.removeEventListener("popstate", f);
  }, []);

  useEffect(() => {
    // Opening a page starts at its top. Back and forward keep the place you left.
    if (pathRef.current !== path && path !== "/" && !viaHistory.current) window.scrollTo({ top: 0, behavior: "instant" });
    viaHistory.current = false;
    pathRef.current = path;
    const root = document.documentElement;
    const study = CASE_STUDIES.find((c) => path === `/projects/${c.slug}`);
    const fixedStop = study?.stop ?? (path === "/" ? null : stopIndex("about"));
    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-stop]"));
    const sheet = document.querySelector<HTMLElement>("[data-sheet]");
    let current = -1;

    const paint = (p: number) => {
      const near = Math.round(p);
      if (near !== current) {
        current = near;
        const s = STOPS[near];
        root.style.setProperty("--ink", s.ink);
        root.style.setProperty("--copy-ink", s.copyInk);
        root.style.setProperty("--deep", s.deep);
        root.style.setProperty("--accent", s.accent);
        root.style.setProperty("--sky", s.sky);
        // Light header text needs shade behind it: some scenes put lamps right there
        root.style.setProperty("--veil", parseInt(s.ink.slice(1, 3), 16) > 128 ? "1" : "0");
        root.dataset.at = s.id;
        window.dispatchEvent(new CustomEvent("stop:change", { detail: near }));
      }
    };

    const update = () => {
      const vh = window.innerHeight;
      const y = window.scrollY;
      if (fixedStop !== null) {
        world.current?.setProgress(fixedStop);
        // Nothing to draw once the page has covered the scene
        const top = sheet ? sheet.getBoundingClientRect().top : Infinity;
        world.current?.setPaused(top < 2);
        paint(fixedStop);
        // The header sits on the sheet once it arrives, so it takes the sheet's colours
        const covered = !!study && top < 40;
        root.toggleAttribute("data-covered", covered);
        root.style.setProperty("--ink", covered ? study.sheet.ink : STOPS[fixedStop].ink);
        if (study) {
          root.style.setProperty("--cover", study.sheet.paper);
          root.style.setProperty("--case-ink", study.sheet.ink);
        }
        return;
      }
      root.removeAttribute("data-covered");
      let p = 0;
      for (let i = 0; i < sections.length; i++) {
        const el = sections[i];
        const top = el.offsetTop;
        const rest = top + Math.max(0, el.offsetHeight - vh); // tall sections hold their scene until they end
        const next = sections[i + 1];
        if (y >= top) p = next ? i + clamp((y - rest) / Math.max(1, next.offsetTop - rest)) : i;
        const gap = Math.max(0, top - y, y + vh - (top + el.offsetHeight));
        const v = 1 - clamp((gap / vh) * 2.1);
        el.style.setProperty("--v", v.toFixed(3));
        el.toggleAttribute("data-away", v < 0.05);
      }
      world.current?.setPaused(false);
      world.current?.setProgress(p);
      paint(p);
    };

    root.dataset.page = path === "/" ? "home" : study ? "case" : "inner";
    world.current?.setClose(!!study);
    // Wait a frame: the router restores scroll after this effect runs
    const id = requestAnimationFrame(update);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    window.addEventListener("world:sync", update);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("world:sync", update);
    };
  }, [path]);

  // Boot
  useEffect(() => {
    let dead = false;
    const el = canvas.current;
    const root = document.documentElement;
    const off = () => {
      root.dataset.world = "off";
      setState("off");
    };
    (async () => {
      try {
        const [{ World }] = await Promise.all([import("@/world/engine"), atMost(document.fonts.ready, 5000)]);
        if (dead || !el) return;
        const labelFont = getComputedStyle(root).getPropertyValue("--font-display") || "Georgia, serif";
        const w = new World(el, {
          skills: SKILLS_DATA,
          labelFont,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        });
        world.current = w;
        const study = CASE_STUDIES.find((c) => pathRef.current === `/projects/${c.slug}`);
        w.setClose(!!study);
        window.dispatchEvent(new Event("world:sync"));
        await w.warm();
        if (dead) return w.dispose();
        w.start();
        publishWorld(w);
        root.dataset.world = "on";
        setState("ready");
        if (process.env.NODE_ENV !== "production") Object.assign(window, { __world: w });
      } catch (err) {
        console.warn("The 3D scene could not start, showing the flat version instead.", err);
        if (!dead) off();
      }
    })();
    return () => {
      dead = true;
      publishWorld(null);
      world.current?.dispose();
      world.current = null;
    };
  }, []);

  // Press a monument to run it, the same as its button
  useEffect(() => {
    let sx = 0;
    let sy = 0;
    const hit = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.(INTERACTIVE)) return -1;
      return world.current?.pick(e.clientX, e.clientY) ?? -1;
    };
    const down = (e: PointerEvent) => {
      sx = e.clientX;
      sy = e.clientY;
    };
    const up = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > 8) return;
      const i = hit(e);
      if (i >= 0) actOn(i);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse") document.documentElement.toggleAttribute("data-over", hit(e) >= 0);
    };
    window.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("pointerup", up, { passive: true });
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return (
    <>
      <div className="stage" aria-hidden="true">
        {state !== "off" && <canvas ref={canvas} />}
        <div className="scrim-top" />
        <div className="scrim" />
      </div>
      <div className="loader" data-state={state} role="status">
        <p>{state === "loading" ? "Setting the scene" : ""}</p>
        <span />
      </div>
    </>
  );
}
