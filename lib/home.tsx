"use client";
import { Button } from "./button";
import Link from "next/link";
import { useEffect, useRef, useState, createContext, useContext } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  MapPin,
  ArrowUpRight,
  ArrowRight,
  ChevronDown,
  Store,
  Search,
  Croissant,
  Coffee,
  Flower2,
  Menu,
  X,
  MapPinned,
  PanelsTopLeft,
  Send,
  Plus,
  ScanSearch,
  Radius,
} from "lucide-react";
import { samples } from "./domain";
export const Branding = createContext("/pinpitch.webp");
export function Logo() {
  const url = useContext(Branding);
  return (
    <Link className="logo" href="/">
      <img src={url} alt="" />
      PinPitch
    </Link>
  );
}
export function Home({
  start,
  go,
}: {
  start: (q: string, c: string, radius: string) => void;
  go: (s: string) => void;
}) {
  const [loc, setLoc] = useState("Thane, Maharashtra"),
    [cat, setCat] = useState("All categories"),
    [radius, setRadius] = useState("5"),
    [menu, setMenu] = useState(false);
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(root);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(".intro>*", {
        opacity: 0,
        y: 12,
        stagger: 0.065,
        duration: 0.52,
        ease: "power2.out",
      });
      gsap.from(".flag", {
        scale: 0.7,
        opacity: 0,
        delay: 0.46,
        stagger: 0.12,
        duration: 0.55,
        ease: "back.out(1.5)",
      });
      gsap.to(".neighborhood", {
        yPercent: 6,
        scrollTrigger: {
          trigger: ".neighborhood",
          start: "top 50%",
          end: "bottom top",
          scrub: 1,
        },
      });
      gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) =>
        gsap.from(el, {
          y: 30,
          opacity: 0,
          duration: 0.72,
          scrollTrigger: { trigger: el, start: "top 92%" },
        }),
      );
    });
    return () => media.revert();
  }, []);
  const actions = [
    {
      icon: MapPinned,
      title: "Find a business",
      text: "Search by neighbourhood and category. Compare nearby businesses and see which ones have no website listed.",
      label: "Find leads",
      url: "/sample",
    },
    {
      icon: ScanSearch,
      title: "Research the business",
      text: "Read what the business offers, check customer feedback and compare nearby websites before deciding what to pitch.",
      label: "Explore a business brief",
      url: "/sample/leads/sample-0?tab=Research",
    },
    {
      icon: PanelsTopLeft,
      title: "Make a demo",
      text: "Turn a business profile into a mobile-friendly website concept. Adjust the copy and colours before sharing.",
      label: "Build a concept",
      url: "/sample/leads/sample-0/demo",
    },
    {
      icon: Send,
      title: "Start a conversation",
      text: "Personalise your opener, log the response and schedule a call from your pipeline.",
      label: "Try a pitch",
      url: "/sample/leads/sample-0?tab=Pitch",
    },
  ];
  return (
    <main className="home" ref={root}>
      <header className="nav">
        <Logo />
        <nav className={menu ? "open" : ""}>
          {[
            ["How it works", "how"],
            ["Features", "features"],
            ["FAQ", "faq"],
          ].map(([t, id]) => (
            <a key={id} href={"#" + id} onClick={() => setMenu(false)}>
              {t}
            </a>
          ))}
        </nav>
        <div className="row">
          <button className="plain sign" onClick={() => go("/auth")}>
            Sign in
          </button>
          <Button variant="dark" onClick={() => go("/sample")}>
            Try demo <ArrowUpRight />
          </Button>
          <button
            aria-label="Menu"
            aria-expanded={menu}
            className="mobile"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <section className="intro">
        <h1>
          Find your next client
          <br />
          right <em>around the corner.</em>
        </h1>
        <p>
          Discover local businesses without a listed website,{" "}
          <br className="wide" />
          build a demo and pitch your services in minutes.
        </p>
        <form
          className="searchbox"
          onSubmit={(e) => {
            e.preventDefault();
            start(loc, cat, radius);
          }}
        >
          <label>
            <MapPin />
            <input
              aria-label="Location"
              required
              value={loc}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setLoc(e.target.value)}
              placeholder="City or area"
            />
          </label>
          <label>
            <Store />
            <select
              aria-label="Business category"
              value={cat}
              onChange={(e) => setCat(e.target.value)}
            >
              {[
                "All categories",
                ...new Set(samples.map((x) => x.category)),
              ].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <ChevronDown size={15} />
          </label>
          <label className="radius">
            <Radius />
            <select
              aria-label="Search radius"
              value={radius}
              onChange={(event) => setRadius(event.target.value)}
            >
              {[1, 3, 5, 10].map((km) => (
                <option key={km} value={km}>
                  {km} km
                </option>
              ))}
            </select>
            <ChevronDown size={15} />
          </label>
          <Button>
            <Search />
            Find leads
          </Button>
        </form>
        <div className="quick">
          Popular{" "}
          {["Bakery", "Café", "Salon", "Fitness"].map((c, i) => (
            <button onClick={() => start(loc, c, radius)} key={c}>
              {["Bakeries", "Cafés", "Salons", "Gyms"][i]}
            </button>
          ))}
        </div>
      </section>
      <div className="scene">
        <div className="neighborhood">
          {[Croissant, Coffee, Flower2].map((Icon, i) => {
            const p = samples[[0, 2, 6][i]];
            return (
              <button
                className={"flag f" + i}
                key={p.id}
                onClick={() => go("/sample/leads/" + p.id)}
              >
                <span>
                  <Icon />
                  {p.name}
                  <ArrowUpRight size={14} />
                </span>
                <i />
              </button>
            );
          })}
        </div>
      </div>
      <section className="below" id="how">
        <div className="reveal">
          <small>HOW IT WORKS</small>
          <h2>
            From a pin to <em>a pitch.</em>
          </h2>
        </div>
        <div id="features" className="features">
          {actions.map(({ icon: Icon, title, text, label, url }) => (
            <article className="reveal" key={title}>
              <Icon />
              <h3>{title}</h3>
              <p>{text}</p>
              <button className="textbtn" onClick={() => go(url)}>
                {label}
                <ArrowRight />
              </button>
            </article>
          ))}
        </div>
        <section
          className="concept-example reveal"
          aria-labelledby="example-heading"
        >
          <div className="concept-about">
            <h2 id="example-heading">Show the owner your idea.</h2>
            <p>
              Open a sample bakery website, edit its menu sections and try it on
              a phone-sized screen.
            </p>
            <Button onClick={() => go("/sample/leads/sample-0/demo")}>
              Open demo studio <ArrowUpRight />
            </Button>
          </div>
          <div className="bakery-preview">
            <div className="preview-bar">
              <PanelsTopLeft size={15} /> Sample website
            </div>
            <div className="bakery-paper">
              <Croissant size={27} />
              <b>Butter &amp; Bloom</b>
              <em>A little taste of the neighbourhood.</em>
              <span>Bakery in Majiwada, Thane</span>
            </div>
          </div>
        </section>
        <div id="faq" className="reveal">
          <h2>Good to know</h2>
          {[
            [
              "Where do the leads come from?",
              "Live search uses regional Overture Maps data. The interactive sample uses fictional Thane businesses, so you can explore the whole workflow without an account.",
            ],
            [
              "Does a missing link mean there is no website?",
              "A missing website is a clue. Check candidate domains, match the location and confirm with the owner before pitching.",
            ],
            [
              "Will PinPitch contact businesses automatically?",
              "You review each pitch. Sample mode simulates outreach and meetings without contacting anyone.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <footer>
          <Logo />
          <a href="#">Back to top ↑</a>
        </footer>
      </section>
    </main>
  );
}

export function BrandProvider({
  value,
  children,
}: {
  value: string;
  children: React.ReactNode;
}) {
  return <Branding.Provider value={value}>{children}</Branding.Provider>;
}
