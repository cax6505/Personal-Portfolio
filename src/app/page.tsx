import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ContactForm } from "@/components/contact-form";
import { MonumentNote } from "@/components/monument-note";
import { Toolkit } from "@/components/toolkit";
import { MoreWork } from "@/components/more-work";
import { CASE_STUDIES } from "@/lib/case-studies";
import { CONTACT_DATA, HERO_DATA } from "@/lib/portfolio-data";
import { STOPS, stopIndex } from "@/lib/stops";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Titles are rendered in 3D. These headings are the same words for screen readers, search, and browsers without WebGL. */
export default function Home() {
  return (
    <>
      <section className="stop intro" id={STOPS[0].id} data-stop>
        <h1 className="world-title">{HERO_DATA.name}</h1>
        <div className="stop-foot">
          <p className="copy">
            Product engineer and AI/ML developer. I build real-time web apps, and I work in natural language processing and computer vision.
          </p>
          <Link className="press" href="/#draftforge">
            See the work
          </Link>
        </div>
      </section>

      {CASE_STUDIES.map((c) => (
        <section className="stop" id={STOPS[c.stop].id} data-stop key={c.slug} aria-labelledby={`${c.slug}-title`}>
          <h2 className="world-title" id={`${c.slug}-title`}>
            {c.title}
          </h2>
          <div className="stop-foot">
            <div className="copy">
              <p className="field">{c.field}</p>
              <p>{c.blurb}</p>
              <p className="links">
                <Link href={`/projects/${c.slug}`}>
                  Read the case study<span className="sr"> for {c.title}</span>
                </Link>
                {c.live && (
                  <a href={c.live} target="_blank" rel="noopener noreferrer">
                    Live app<span className="sr"> for {c.title}</span>
                  </a>
                )}
                <a href={c.repo} target="_blank" rel="noopener noreferrer">
                  Source<span className="sr"> for {c.title} on GitHub</span>
                </a>
              </p>
            </div>
            <MonumentNote stop={c.stop} hint={c.hint} action={c.action} />
            <Link className="shot" href={`/projects/${c.slug}`} tabIndex={-1} aria-hidden="true">
              <Image src={c.image.src} width={c.image.width} height={c.image.height} alt="" sizes="(max-width: 60rem) 92vw, 20rem" style={{ objectPosition: c.image.focus }} />
            </Link>
          </div>
        </section>
      ))}

      <section className="stop" id="more" data-stop aria-labelledby="more-title">
        <h2 className="world-title" id="more-title">
          More work
        </h2>
        <div className="stop-foot">
          <MoreWork stop={stopIndex("more")} />
        </div>
      </section>

      <section className="stop" id="toolkit" data-stop aria-labelledby="toolkit-title">
        <h2 className="world-title" id="toolkit-title">
          Toolkit
        </h2>
        <div className="stop-foot">
          <Toolkit />
        </div>
      </section>

      <section className="stop about" id="about" data-stop aria-labelledby="about-title">
        <div className="about-body">
          <h2 id="about-title">I like systems that stay correct when everyone shows up at once.</h2>
          <div className="about-grid">
            <div>
              <h3>Experience</h3>
              <p>
                <strong>Product Engineer Intern, IIT Roorkee (SSF)</strong>
                <br />
                Remote, November 2024 to April 2025
              </p>
              <ul>
                <li>Raised application completion by 40% with a recommendation engine that matches people to schemes and jobs.</li>
                <li>Cut load times on slow networks with code splitting and lazy loading.</li>
                <li>Wrote 50+ Cypress end-to-end tests, and a Python pipeline that collects scheme data from government portals.</li>
                <li>Designed the mobile-first interface in Figma and built its React component library.</li>
              </ul>
            </div>
            <div>
              <h3>Machine learning</h3>
              <p>
                <strong>Natural language</strong>
                <br />
                Query parsing, hybrid search and agent workflows in <Link href="/projects/halfspace">HalfSpace</Link>, model routing in <Link href="/projects/modelroute">ModelRoute</Link>.
              </p>
              <p>
                <strong>Computer vision</strong>
                <br />A <Link href="/projects/malaria-cells">malaria detector</Link> reproduced and audited in PyTorch, and a skin tone classifier built on EfficientNet.
              </p>
            </div>
            <div>
              <h3>Recognition</h3>
              <p>
                <strong>Amazon ML Summer School</strong>
                <br />
                One of about 3,000 selected from more than 130,000 applicants.
              </p>
              <p>
                <strong>StealthFire Hackathon, 3rd of 25 teams</strong>
                <br />A QR-based digital student ID that solves the lost card problem.
              </p>
              <h3>Education</h3>
              <p>
                <strong>B.Tech, Computer Science and AI</strong>
                <br />
                Newton School of Technology, Rishihood University. 2023 to present.
              </p>
              <p className="links">
                <Link href="/resume">Full résumé</Link>
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="stop contact" id="contact" data-stop aria-labelledby="contact-title">
        <h2 className="world-title" id="contact-title">
          Say hello
        </h2>
        <div className="contact-body">
          <p>Have a role, an internship or something you want built? Write to me and the boat will carry it over.</p>
          <ContactForm />
          <p className="links">
            <a href={CONTACT_DATA.socials.email}>{CONTACT_DATA.email}</a>
            <a href={CONTACT_DATA.socials.github} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            <a href={CONTACT_DATA.socials.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn
            </a>
          </p>
        </div>
      </section>
    </>
  );
}
