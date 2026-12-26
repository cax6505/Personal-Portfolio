import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { MonumentNote } from "@/components/monument-note";
import { CASE_STUDIES, caseBySlug } from "@/lib/case-studies";

export function CaseStudy({ slug, children }: { slug: string; children: React.ReactNode }) {
  const c = caseBySlug(slug);
  const next = CASE_STUDIES[(CASE_STUDIES.indexOf(c) + 1) % CASE_STUDIES.length];
  const vars = {
    "--paper": c.sheet.paper, "--sheet-ink": c.sheet.ink, "--soft": c.sheet.soft, "--line": c.sheet.line,
    "--sheet-accent": c.sheet.accent, "--panel": c.sheet.panel,
    "--on-accent": parseInt(c.sheet.paper.slice(1, 3), 16) > 128 ? c.sheet.paper : "#1c120b",
    "--next-paper": next.sheet.paper, "--next-ink": next.sheet.ink, "--next-accent": next.sheet.accent,
  } as CSSProperties;
  return (
    <article className="case" style={vars}>
      <div className="case-hero">
        <div>
          <h1>{c.title}</h1>
          <p className="lead">{c.lead}</p>
          <p className="links">
            {c.live && (
              <a href={c.live} target="_blank" rel="noopener noreferrer">
                Open the live app
              </a>
            )}
            <a href={c.repo} target="_blank" rel="noopener noreferrer">
              Source on GitHub
            </a>
          </p>
          <div className="case-note">
            <MonumentNote stop={c.stop} hint={c.hint} action={c.action} />
          </div>
        </div>
      </div>
      <div className="sheet" data-sheet data-solid>
        <div className="sheet-in">
          <dl className="figures">
            {c.figures.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
          <figure className="capture">
            <Image src={c.image.src} width={c.image.width} height={c.image.height} alt={c.image.alt} sizes="(max-width: 70rem) 92vw, 70rem" />
            <figcaption>{c.image.caption}</figcaption>
          </figure>
          <p className="stack">
            {c.tech.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </p>
          <div className="prose">{children}</div>
        </div>
        <Link className="next" href={`/projects/${next.slug}`}>
          <span>Next project</span>
          <strong>{next.title}</strong>
        </Link>
      </div>
    </article>
  );
}
