"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  MapPin,
  Search,
  ArrowUpRight,
  Bookmark,
  ArrowLeft,
  Copy,
  Globe,
  Phone,
  Mail,
  Check,
  Sparkles,
  Store,
} from "lucide-react";
import {
  samples,
  centres,
  rank,
  distance,
  ideas,
  peersFor,
  Place,
  Props,
  Demo,
  stages,
} from "./domain";
import { db } from "./db";
import { sendMail } from "./workspace";
const MapView = dynamic(() => import("./ExplorerMap"), { ssr: false });
const first = Object.keys(centres)[0];
function local(q: string) {
  const coordinates = q
    .trim()
    .match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/);
  if (coordinates) {
    const lat = Number(coordinates[1]),
      lng = Number(coordinates[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return [lat, lng];
  }
  return centres[
    Object.keys(centres).find(
      (k) =>
        k.toLowerCase().startsWith(q.toLowerCase().trim()) ||
        k.split(",")[0].toLowerCase() === q.toLowerCase().trim(),
    ) || ""
  ];
}
async function search(
  sample: boolean,
  q: string,
  r: number,
  cat: string,
  contacts: boolean,
  presence: string,
) {
  let center = local(q);
  const geo = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
  if (!center && !sample && geo) {
    const result = (
      await (
        await fetch(
          "https://api.geoapify.com/v1/geocode/search?limit=1&format=json&text=" +
            encodeURIComponent(q) +
            "&apiKey=" +
            geo,
        )
      ).json()
    ).results[0];
    if (result) center = [result.lat, result.lon];
  }
  if (!center) throw Error("Try Thane, Naupada, Vartak Nagar or Majiwada.");
  if (sample) return { center, list: samples };
  const { data, error } = await db().rpc("discover_places", {
    lat0: center[0],
    lng0: center[1],
    km: r,
    cat: cat === "All categories" ? "" : cat,
    contacts,
    presence,
  });
  if (error)
    throw Error(
      "Could not load places. Check Supabase and the regional import.",
    );
  return { center, list: data as Place[] };
}
export function Explore({ sample, nav, data, save, uid }: Props) {
  const params = useSearchParams(),
    q = params.get("location") || first,
    c = params.get("category") || "All categories",
    radius = Math.min(
      10,
      Math.max(1, Math.round(Number(params.get("radius")) || 5)),
    );
  const [contact, set] = useState(false),
    [near, sort] = useState(false),
    [hover, focus] = useState(""),
    [map, toggle] = useState(true);
  const presence = params.get("presence") || "any";
  const minimum = Number(params.get("score")) || 0;
  const [pageSize, setPageSize] = useState(25);
  const [requestedPage, setPage] = useState(1);
  const result = useQuery({
    queryKey: ["places", sample, q, radius, c, contact, presence],
    queryFn: () => search(sample, q, radius, c, contact, presence),
  });
  const list = result.data?.list || [],
    center = result.data?.center || centres[first];
  const hits = list
    .map((p) => ({ p, km: distance(p, center) }))
    .filter(
      ({ p, km }) =>
        km <= radius &&
        !p.website &&
        (c === "All categories" ||
          p.category.toLowerCase().includes(c.toLowerCase())) &&
        (!contact || p.email || p.phone) &&
        (presence === "any" || (presence === "social") === !!p.social) &&
        data.leads[p.id]?.status !== "Site found" &&
        data.leads[p.id]?.stage !== "Do not contact",
    )
    .map(({ p, km }) => ({
      p,
      km,
      score: rank(
        p,
        sample ? peersFor(p, list) : [],
        km,
        radius,
        data.profile.skills,
        data.leads[p.id]?.status,
      ).total,
    }))
    .filter((hit) => hit.score >= minimum)
    .sort((a, b) => (near ? a.km - b.km : b.score - a.score))
    .slice(0, 25);
  const pages = Math.max(1, Math.ceil(hits.length / pageSize));
  const page = Math.min(requestedPage, pages);
  const offset = (page - 1) * pageSize;
  function open(p: Place) {
    const options = new URLSearchParams(params);
    options.set("center", center.join(","));
    nav("/leads/" + p.id + "?" + options);
  }
  return (
    <div className="stack">
      <div className="between">
        <h1>Discover leads</h1>
        <button className="btn outline" onClick={() => toggle(!map)}>
          {map ? "Hide" : "Show"} map
        </button>
      </div>
      <form
        key={params.toString()}
        className="filters"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          const f = new FormData(e.currentTarget);
          nav(
            "/discover?" +
              new URLSearchParams(
                Object.fromEntries(f) as Record<string, string>,
              ),
          );
        }}
      >
        <input
          name="location"
          defaultValue={q}
          aria-label="Location"
          required
          list="locations"
        />
        <datalist id="locations">
          {Object.keys(centres).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </datalist>
        <input
          list="categories"
          name="category"
          defaultValue={c}
          onFocus={(e) => e.target.select()}
          aria-label="Category"
        />
        <datalist id="categories">
          {["All categories", ...new Set(samples.map((p) => p.category))].map(
            (v) => (
              <option key={v}>{v}</option>
            ),
          )}
        </datalist>
        <select name="radius" defaultValue={radius} aria-label="Radius">
          {[1, 3, 5, 10].map((r) => (
            <option key={r} value={r}>
              {r} km
            </option>
          ))}
        </select>
        <select
          name="presence"
          aria-label="Website status"
          defaultValue={presence}
        >
          <option value="any">Any web presence</option>
          <option value="social">Social only</option>
          <option value="unlisted">No web links listed</option>
        </select>
        <select
          name="score"
          aria-label="Minimum opportunity score"
          defaultValue={minimum}
        >
          <option value="0">Any score</option>
          {[40, 60, 80].map((n) => (
            <option key={n} value={n}>
              Score {n}+
            </option>
          ))}
        </select>
        <button className="btn">
          <Search />
          Search
        </button>
      </form>
      <div className="between">
        <b>
          {result.isLoading ? "Searching…" : hits.length + " opportunities"}
        </b>
        <label>
          <input
            type="checkbox"
            checked={contact}
            onChange={(e) => set(e.target.checked)}
          />{" "}
          Contact available
        </label>
        <button className="textbtn" onClick={() => sort(!near)}>
          {near ? "Nearest first" : "Highest score"} ↓
        </button>
      </div>
      <div className={map ? "split" : ""}>
        <div className="stack">
          {!hits.length && !result.isLoading && (
            <div className="panel stack">
              <p>
                {result.error?.message ||
                  "No matching leads here. Widen your radius or check regional coverage."}
              </p>
              <button className="textbtn" onClick={() => nav("/discover")}>
                Reset to Thane
              </button>
            </div>
          )}
          {hits.slice(offset, offset + pageSize).map(({ p, km, score }, i) => (
            <article
              className="lead panel"
              key={p.id}
              onMouseEnter={() => focus(p.id)}
              onMouseLeave={() => focus("")}
            >
              <button className="leadopen" onClick={() => open(p)}>
                <span className="num">{offset + i + 1}</span>
                <div>
                  <h3>{p.name}</h3>
                  <p>
                    {p.category} · {km.toFixed(1)} km
                  </p>
                  <p className="lead-address">{p.address}</p>
                  <span className="tag">
                    {data.leads[p.id]?.status ||
                      (p.social ? "Social only" : "No site listed")}
                  </span>{" "}
                  {p.phone && <Phone />} {p.email && <Mail />}
                </div>
                <strong>
                  {score}
                  <small>/100</small>
                </strong>
              </button>
              <button
                aria-label={"Save " + p.name}
                onClick={() => {
                  save(p, {});
                  if (sample || uid) toast.success("Saved in Pipeline");
                }}
              >
                <Bookmark fill={data.leads[p.id] ? "currentColor" : "none"} />
              </button>
            </article>
          ))}
          {hits.length > 0 && (
            <div className="results-pages">
              <label>
                Rows{" "}
                <select
                  aria-label="Rows per page"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                </select>
              </label>
              {pages > 1 && (
                <>
                  <button
                    disabled={page === 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </button>
                  <span>
                    {page} / {pages}
                  </span>
                  <button
                    disabled={page === pages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        {map && (
          <div className="mapview">
            <MapView
              sample={sample}
              center={center}
              radius={radius}
              rows={hits.map((h) => h.p)}
              open={open}
              active={hover}
              onArea={(lat, lng) => {
                const next = new URLSearchParams(params);
                next.set("location", lat.toFixed(5) + ", " + lng.toFixed(5));
                nav("/discover?" + next);
              }}
            />
          </div>
        )}
      </div>
      {!sample && (
        <p>
          Places © Overture Maps Foundation and contributors ·{" "}
          <a href="https://docs.overturemaps.org/guides/places/">
            Data & licences
          </a>
        </p>
      )}
    </div>
  );
}
export function Detail(props: Props & { id: string; editor: boolean }) {
  const { id, sample, data, nav, save, uid } = props,
    params = useSearchParams();
  const [tab, change] = useState(params.get("tab") || "Overview"),
    [busy, work] = useState(false);
  const l = Object.hasOwn(data.leads, id) ? data.leads[id] : undefined;
  const { data: record, isLoading } = useQuery({
    queryKey: ["place", sample, id],
    queryFn: async () => {
      if (sample) {
        const p = samples.find((x) => x.id === id);
        return p ? { p, peers: peersFor(p, samples) } : null;
      }
      const client = db(),
        { data } = await client
          .from("places")
          .select("*")
          .eq("id", id)
          .single();
      return data
        ? {
            p: data as Place,
            peers:
              ((await client.rpc("peers", { pid: id })).data as Place[]) || [],
          }
        : null;
    },
  });
  if (!record)
    return <p>{isLoading ? "Loading profile…" : "Business unavailable."}</p>;
  const { p, peers } = record;
  const origin = params.get("center")?.split(",").map(Number);
  const center =
    origin?.length === 2 && origin.every(Number.isFinite)
      ? origin
      : local(params.get("location") || first) || centres[first];
  const { parts, total } = rank(
    p,
    peers,
    distance(p, center),
    Number(params.get("radius")) || 5,
    data.profile.skills,
    l?.status,
  );
  const features = l?.research?.ideas || ideas(p);
  const description =
    "A " +
    features[0].toLowerCase() +
    " could help customers compare options before getting in touch. Ask which questions the team answers most often.";
  async function analyze() {
    work(true);
    try {
      let extra = {};
      if (!sample) {
        const r = await fetch("/api/enrich", {
          method: "POST",
          body: JSON.stringify({ id }),
        });
        if (!r.ok) throw Error();
        extra = await r.json();
      }
      save(p, {
        stage: l?.stage && l.stage !== "Saved" ? l.stage : "Researched",
        research: {
          analysis: description,
          ideas: ideas(p),
          sources: [],
          checked: new Date().toISOString(),
          email: "",
          call: "",
          ...extra,
        },
      });
      toast.success(sample ? "Sample research ready" : "Research refreshed");
    } catch {
      toast.error("Research unavailable. Showing category suggestions.");
    } finally {
      work(false);
    }
  }
  if (props.editor) return <Editor {...props} p={p} />;
  const back = new URLSearchParams(params);
  back.delete("tab");
  return (
    <div className="stack">
      <button className="textbtn" onClick={() => nav("/discover?" + back)}>
        <ArrowLeft />
        Discover
      </button>
      <div className="between">
        <div>
          <h1>{p.name}</h1>
          <p>
            {p.category} · {p.address}
          </p>
        </div>
        <button
          className="btn"
          onClick={() => (l ? nav("/pipeline") : save(p, {}))}
        >
          {l ? <Check /> : <Bookmark />}
          {l ? "In pipeline" : "Save lead"}
        </button>
      </div>
      <div className="tabs">
        {["Overview", "Research", "Demo", "Pitch"].map((t) => (
          <button
            className={t === tab ? "current" : ""}
            key={t}
            onClick={() => change(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Overview" ? (
        <div className="cols">
          <article className="panel stack">
            <h2>Business details</h2>
            <p>
              <MapPin /> {p.address}
            </p>
            <p>
              <Phone /> {p.phone || "Phone unavailable"}
            </p>
            <p>
              <Mail /> {p.email || "Email unavailable"}
            </p>
            <p>
              <Globe /> {p.social || "No social link listed"}
            </p>
            <p>
              Source · {p.source || "Overture Maps"}
              {p.source_credits?.length
                ? " · " +
                  [...new Set(p.source_credits.map((s) => s.dataset))].join(
                    ", ",
                  )
                : ""}
            </p>
            {!sample && (
              <a
                className="textbtn"
                target="_blank"
                rel="noreferrer"
                href={
                  "https://www.google.com/maps/search/?api=1&query=" +
                  encodeURIComponent(p.name + " " + p.address)
                }
              >
                Check Google Maps <ArrowUpRight />
              </a>
            )}
            <label>
              Website verification
              <select
                value={
                  l?.status || (p.social ? "Social only" : "No site listed")
                }
                onChange={(e) => save(p, { status: e.target.value })}
              >
                {[
                  "No site listed",
                  "Social only",
                  "Uncertain",
                  "Site found",
                  "No match found",
                  "Owner confirmed",
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <button className="btn" onClick={() => change("Research")}>
              Explore research <ArrowUpRight />
            </button>
          </article>
          <article className="panel stack">
            <h2>Opportunity score · {total}/100</h2>
            {Object.entries(parts).map(([name, v], i) => (
              <div key={name}>
                <div className="between">
                  {name}
                  <b>
                    {v}/{[30, 25, 20, 15, 10][i]}
                  </b>
                </div>
                <progress value={v} max={[30, 25, 20, 15, 10][i]} />
              </div>
            ))}
            <p>
              Scores help prioritise outreach. Confirm website status before
              pitching.
            </p>
          </article>
        </div>
      ) : tab === "Research" ? (
        <div className="cols">
          <article className="panel stack">
            <h2>Website opportunities</h2>
            <p>{l?.research?.analysis || description}</p>
            {features.map((t) => (
              <b key={t}>✧ {t}</b>
            ))}
            {l?.research && (
              <p>
                Checked {new Date(l.research.checked).toLocaleString()} · Review
                domain matches manually
              </p>
            )}
            {l?.research?.sources.map((s) => (
              <a
                key={s.url}
                target="_blank"
                rel="noreferrer"
                className="textbtn"
                href={s.url}
              >
                {s.title}
                <ArrowUpRight />
              </a>
            ))}
            <button
              className="btn"
              disabled={busy}
              onClick={() => (!sample && !uid ? nav("/auth") : analyze())}
            >
              <Sparkles />
              {busy
                ? "Researching…"
                : sample
                  ? "Run sample research"
                  : l?.research
                    ? "Refresh research"
                    : "Research business"}
            </button>
          </article>
          <article className="panel stack">
            <h2>Within 2 km</h2>
            <p>
              {peers.filter((t) => t.website).length} of {peers.length} nearby
              peers have a website listed.
            </p>
            {peers.map((x) => (
              <div key={x.id} className="between">
                {x.name}
                <span className="tag">
                  {x.website ? "Website" : "Unlisted"}
                </span>
              </div>
            ))}
            <button className="textbtn" onClick={() => change("Demo")}>
              Create a concept <ArrowUpRight />
            </button>
          </article>
        </div>
      ) : tab === "Demo" ? (
        <article className="panel stack">
          <h2>{l?.demo?.headline || "Build a website concept"}</h2>
          <p>{features.join(" · ")}</p>
          <button className="btn" onClick={() => nav("/leads/" + id + "/demo")}>
            Open demo studio
          </button>
        </article>
      ) : (
        <Pitch {...props} p={p} />
      )}
    </div>
  );
}
export function Site({
  place,
  demo,
}: {
  place: Pick<Place, "name" | "address">;
  demo: Demo;
}) {
  return (
    <div className={"site " + demo.theme}>
      <b>
        <Store /> {place.name}
      </b>
      <h2>{demo.headline}</h2>
      <p>{demo.body}</p>
      <div
        className="illustration"
        role="img"
        aria-label="Illustration of a neighbourhood shopping street"
      />
      <div>
        {demo.items.map((v, i) => (
          <article key={i}>
            <small>0{i + 1}</small>
            {v}
          </article>
        ))}
      </div>
      <p>
        <MapPin /> {place.address}
      </p>
    </div>
  );
}
function Editor({ p, data, save, nav, sample, uid }: Props & { p: Place }) {
  const lead = data.leads[p.id],
    list = lead?.research?.ideas || ideas(p);
  const food = /bak|café|food|restaurant/i.test(p.category);
  const [demo, set] = useState<Demo>(
    lead?.demo || {
      theme: food ? "peach" : /education/i.test(p.category) ? "sky" : "sage",
      headline: food
        ? "A little taste of the neighbourhood."
        : "Welcome to " + p.name,
      body:
        "Discover " +
        p.name +
        " in " +
        p.address +
        ". " +
        (food
          ? "Take a look at our menu and get in touch about your next order."
          : "Explore our services and get in touch to plan your visit."),
      items: list,
    },
  );
  const [small, toggle] = useState(false);
  async function store(publish: boolean) {
    if (!sample && !uid) return nav("/auth");
    if (
      !demo.headline.trim() ||
      !demo.items.some((i) => i.trim()) ||
      demo.items.length > 8
    )
      return toast.error("Add a headline and one to eight sections");
    const slug =
      lead?.demo?.slug || (sample ? "sample-" : "") + crypto.randomUUID();
    const expiry = new Date(Date.now() + 7 * 86400000).toISOString();
    const snapshot = {
      headline: demo.headline,
      body: demo.body,
      theme: demo.theme,
      items: demo.items.map((i) => i.trim()).filter(Boolean),
    };
    if (!sample) {
      const res = publish
        ? await db()
            .from("demo_sites")
            .upsert({
              slug,
              owner: uid,
              expires: expiry,
              snapshot: {
                place: { name: p.name, address: p.address },
                demo: snapshot,
              },
            })
        : await db().from("demo_sites").delete().eq("slug", slug);
      if (res.error) return toast.error("Unable to update link");
    }
    const updated = publish ? { ...snapshot, slug, expiry } : snapshot;
    save(p, {
      demo: updated,
      stage: stages.indexOf(lead?.stage) < 2 ? "Demo ready" : lead.stage,
    });
    set(updated);
    toast.success(publish ? "Preview ready" : "Draft saved, link disabled");
  }
  return (
    <div className="stack">
      <button className="textbtn" onClick={() => nav("/leads/" + p.id)}>
        ← {p.name}
      </button>
      <div className="between">
        <h1>Demo studio</h1>
        <button className="textbtn" onClick={() => toggle(!small)}>
          {small ? "Desktop" : "Mobile"} preview
        </button>
      </div>
      <div className="editor">
        <div className="panel stack">
          <label>
            Style
            <select
              value={demo.theme}
              onChange={(e) => set({ ...demo, theme: e.target.value })}
            >
              <option value="peach">Peach · Food</option>
              <option value="sage">Sage · Services</option>
              <option value="sky">Sky · Education</option>
            </select>
          </label>
          <label>
            Headline
            <input
              value={demo.headline}
              onChange={(e) => set({ ...demo, headline: e.target.value })}
            />
          </label>
          <label>
            Introduction
            <textarea
              value={demo.body}
              onChange={(e) => set({ ...demo, body: e.target.value })}
            />
          </label>
          <label>
            Sections, one per line
            <textarea
              value={demo.items.join("\n")}
              onChange={(e) =>
                set({ ...demo, items: e.target.value.split("\n") })
              }
            />
          </label>
          <button
            className="textbtn"
            onClick={() =>
              navigator.clipboard
                .writeText(
                  "Build a responsive unofficial " +
                    p.category +
                    " concept for " +
                    p.name +
                    " using " +
                    JSON.stringify({
                      headline: demo.headline,
                      intro: demo.body,
                      sections: demo.items,
                    }) +
                    ". No fabricated reviews or prices. Disable transactions.",
                )
                .then(() => toast.success("Prompt copied"))
            }
          >
            Copy builder prompt <Copy />
          </button>
          <button className="btn" onClick={() => store(true)}>
            {sample ? "Create local preview" : "Publish for 7 days"}
          </button>
          <button className="btn outline" onClick={() => store(false)}>
            {lead?.demo?.slug ? "Revoke link & save draft" : "Save draft"}
          </button>
          {lead?.demo?.slug && (
            <>
              <a
                target="_blank"
                className="textbtn"
                href={"/demo/" + lead.demo.slug}
              >
                Open preview <ArrowUpRight />
              </a>
              <button
                onClick={() =>
                  navigator.clipboard
                    .writeText(location.origin + "/demo/" + lead.demo?.slug)
                    .then(() => toast.success("Link copied"))
                }
              >
                Copy {sample ? "device-only " : ""}link
              </button>
              <button
                className="btn dark"
                onClick={() => nav("/leads/" + p.id + "?tab=Pitch")}
              >
                Prepare pitch
              </button>
            </>
          )}
        </div>
        <div
          style={{
            maxWidth: small ? 365 : undefined,
            margin: "0 auto",
            width: "100%",
          }}
        >
          <Site place={p} demo={demo} />
        </div>
      </div>
    </div>
  );
}
function Pitch({ p, data, sample, save, nav, uid }: Props & { p: Place }) {
  const l = data.leads[p.id],
    profile = data.profile;
  const [channel, choose] = useState("Email"),
    [tone, setTone] = useState("Friendly"),
    [language, lang] = useState(profile.language);
  const [now] = useState(Date.now);
  const link =
    l?.demo?.slug && Date.parse(l.demo.expiry!) > now
      ? location.origin + "/demo/" + l.demo.slug
      : "";
  const who = profile.name || "a local web developer";
  const intro = tone === "Formal" ? "Hello" : "Hi";
  const idea = (l?.research?.ideas || ideas(p))[0];
  const lines: Record<string, string> = {
    English:
      intro +
      " " +
      p.name +
      " team,\n\n" +
      (channel === "Call"
        ? l?.research?.call ||
          "This is " +
            who +
            ". Is now a good time? How do you currently handle customer enquiries?"
        : l?.research?.email ||
          "I’m " +
            who +
            ". Could a website with a " +
            idea.toLowerCase() +
            " make it easier for your customers to reach you? I’d love to share a quick concept."),
    Hindi:
      "नमस्ते " +
      p.name +
      " टीम, मैं " +
      who +
      " हूँ। क्या हम आपकी वेबसाइट पर " +
      idea +
      " के बारे में बात कर सकते हैं?",
    Marathi:
      "नमस्कार " +
      p.name +
      " टीम, मी " +
      who +
      ". तुमच्या वेबसाइटवर " +
      idea +
      " या सुविधेबद्दल थोडं बोलता येईल का?",
    Hinglish:
      "Hi " +
      p.name +
      " team, main " +
      who +
      " hoon. Kya hum aapki website ke liye " +
      idea +
      " ke baare mein baat kar sakte hain?",
  };
  const [edit, update] = useState<string | null>(null),
    [subject, subjectSet] = useState("A website idea for " + p.name);
  const body =
    edit ??
    [lines[language], link, profile.portfolio].filter(Boolean).join("\n\n");
  function log(thread?: string) {
    save(p, {
      stage: "Contacted",
      thread,
      history: [
        new Date().toLocaleDateString() + " · " + channel,
        ...(l?.history || []),
      ],
    });
    nav("/pipeline");
  }
  if (l?.stage === "Do not contact")
    return <p>Outreach disabled for this lead.</p>;
  const phone = p.phone?.replace(/\D/g, "");
  return (
    <div className="panel stack">
      <div className="filters">
        {["Email", "Call", "WhatsApp"].map((x) => (
          <button
            key={x}
            className={"btn " + (channel === x ? "" : "outline")}
            onClick={() => {
              choose(x);
              update(null);
            }}
          >
            {x}
          </button>
        ))}
        <select
          aria-label="Language"
          value={language}
          onChange={(e) => {
            lang(e.target.value);
            update(null);
          }}
        >
          {Object.keys(lines).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        {language === "English" && (
          <select
            aria-label="Tone"
            value={tone}
            onChange={(e) => {
              setTone(e.target.value);
              update(null);
            }}
          >
            <option>Friendly</option>
            <option>Formal</option>
          </select>
        )}
      </div>
      {channel === "Email" && (
        <input
          aria-label="Subject"
          value={subject}
          onChange={(e) => subjectSet(e.target.value)}
        />
      )}
      <textarea
        aria-label="Pitch"
        rows={7}
        value={body}
        onChange={(e) => update(e.target.value)}
      />
      {channel === "Call" && (
        <p>
          Already on social media? Ask whether one link with services and
          opening hours would save time.
        </p>
      )}
      <div className="row wrap">
        <button
          className="btn outline"
          onClick={() =>
            navigator.clipboard
              .writeText(body)
              .then(() => toast.success("Copied"))
          }
        >
          <Copy />
          Copy pitch
        </button>
        {!sample &&
          uid &&
          channel === "Email" &&
          p.email &&
          /^[^\s@]+@[^\s@]+$/.test(p.email) && (
            <>
              <a
                className="btn outline"
                href={
                  "mailto:" +
                  encodeURIComponent(p.email) +
                  "?subject=" +
                  encodeURIComponent(subject) +
                  "&body=" +
                  encodeURIComponent(body)
                }
              >
                Open email
              </a>
              {sendMail.enabled && (
                <button
                  className="btn"
                  onClick={() => {
                    if (confirm("Send to " + p.email + " via Gmail?"))
                      sendMail(p.email!, subject, body)
                        .then(log)
                        .catch(() => toast.error("Could not send"));
                  }}
                >
                  Send via Gmail
                </button>
              )}
            </>
          )}
        {!sample && uid && phone && channel !== "Email" && (
          <a
            className="btn outline"
            href={
              channel === "Call"
                ? "tel:" + p.phone
                : "https://wa.me/" + phone + "?text=" + encodeURIComponent(body)
            }
          >
            Open {channel}
          </a>
        )}
        <button
          className="btn"
          onClick={() => (!uid && !sample ? nav("/auth") : log())}
        >
          {sample ? "Simulate outreach" : "Log contact"}
        </button>
      </div>
    </div>
  );
}
