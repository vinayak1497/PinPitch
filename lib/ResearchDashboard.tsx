"use client";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Compass,
  FileSearch,
  Globe,
  MapPinned,
  MessageSquare,
  RefreshCw,
  Star,
} from "lucide-react";
import type { ReactNode } from "react";
import type { Place, Research } from "./domain";
import {
  host,
  opportunityPlan,
  peersForBrief,
  webUrl,
  type Finding,
} from "./research";

function Citation({
  source,
  children,
}: {
  source?: string;
  children?: ReactNode;
}) {
  if (source === "sample")
    return <small className="citation">Sample evidence</small>;
  const url = webUrl(source);
  return url ? (
    <a className="citation" href={url} target="_blank" rel="noreferrer">
      {children || host(url)} <ArrowUpRight size={12} />
    </a>
  ) : null;
}
function Unknown({ detail }: { detail?: string }) {
  return (
    <span className="unavailable">
      Information unavailable{detail ? " · " + detail : ""}
    </span>
  );
}
function Findings({ items }: { items?: Finding[] }) {
  return items?.length ? (
    <ul className="findings">
      {items.map((x, i) => (
        <li key={i}>
          {x.text} <Citation source={x.source} />
        </li>
      ))}
    </ul>
  ) : (
    <Unknown />
  );
}

export function ResearchDashboard({
  p,
  peers,
  report,
  busy,
  sample,
  signedIn,
  verification,
  run,
  openDemo,
}: {
  p: Place;
  peers: Place[];
  report?: Research;
  busy: boolean;
  sample: boolean;
  signedIn: boolean;
  verification?: string;
  run: () => void;
  openDemo: () => void;
}) {
  const brief = report?.brief;
  const website = webUrl(p.website) || webUrl(brief?.mapFacts?.website);
  const comparisons = brief?.peers || peersForBrief(p, peers);
  const opportunities = brief?.opportunities || opportunityPlan(p, [], website);
  const evidence =
    brief?.evidence ||
    report?.sources.map((s) => ({ ...s, excerpt: "" })) ||
    [];
  const label = busy
    ? "Researching…"
    : sample
      ? "Run sample research"
      : !signedIn
        ? "Sign in to research"
        : report
          ? "Refresh research"
          : "Research business";
  const addressSource = p.source || "Place record";
  return (
    <section className="research-desk" aria-label="Business research">
      <header className="brief-heading">
        <div>
          <h2>Business research</h2>
          <p>
            {report
              ? "Checked " + new Date(report.checked).toLocaleString()
              : "Run research to check business listings, reviews and nearby peers."}
          </p>
        </div>
        <button className="btn" disabled={busy} onClick={run}>
          {busy || report ? <RefreshCw size={16} /> : <FileSearch size={16} />}{" "}
          {label}
        </button>
      </header>
      {!brief && report && (
        <details className="research-note">
          <summary>Earlier research · refresh to update the brief</summary>
          <p>{report.analysis}</p>
          <p>{report.ideas.join(" · ")}</p>
        </details>
      )}
      {brief && (
        <nav className="brief-index" aria-label="Research sections">
          <a href="#business-brief">Business brief</a>
          <a href="#customer-reviews">Reviews</a>
          <a href="#website-opportunities">Website opportunities</a>
          <a href="#nearby-comparisons">Nearby comparisons</a>
          <a href="#research-sources">Sources</a>
        </nav>
      )}
      <div className="brief-overview" id="business-brief">
        <article className="brief-story">
          <div className="brief-kicker">
            <BookOpen size={17} /> Business brief
          </div>
          <h3>What the business does</h3>
          <p className="story-summary">
            {brief
              ? report?.analysis
              : p.name +
                " is listed under " +
                p.category +
                " in " +
                p.address +
                "."}
          </p>
          {brief?.summarySource ? (
            <Citation source={brief.summarySource} />
          ) : (
            <span className="citation">{addressSource}</span>
          )}
          <div className="story-detail">
            <h4>Products &amp; services</h4>
            <Findings items={brief?.offerings} />
          </div>
          <div className="story-detail">
            <h4>Customers served</h4>
            <Findings items={brief?.audience} />
          </div>
          <div className="story-detail">
            <h4>Business background</h4>
            <Findings items={brief?.businessFacts} />
          </div>
        </article>
        <div className="brief-record">
          <h3>
            <Globe size={19} /> Digital presence
          </h3>
          <dl>
            {(
              [
                [
                  "Independent website",
                  website ? (
                    <Citation source={website} />
                  ) : (
                    verification || "No website in the place record"
                  ),
                ],
                ...(brief?.candidateSite && !website
                  ? [
                      [
                        "Website to verify",
                        <Citation
                          key="candidate"
                          source={brief.candidateSite}
                        />,
                      ],
                    ]
                  : []),
                [
                  "Social profile",
                  webUrl(p.social) ? (
                    <Citation source={p.social} />
                  ) : (
                    p.social || <Unknown />
                  ),
                ],
                ["Phone", p.phone || brief?.mapFacts?.phone || <Unknown />],
                ["Email", p.email || brief?.mapFacts?.email || <Unknown />],
                ["Opening hours", brief?.mapFacts?.hours || <Unknown />],
                ["Address", p.address],
              ] as [string, ReactNode][]
            ).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <small>{addressSource}</small>{" "}
          {brief?.mapFacts && (
            <Citation source={brief.mapFacts.source}>
              Geoapify / map data
            </Citation>
          )}
        </div>
      </div>
      <article className="brief-section" id="customer-reviews">
        <h3>
          <MessageSquare />
          Customer reviews
        </h3>
        {brief?.reviews.length ? (
          <div className="review-grid">
            {brief.reviews.map((r) => (
              <div key={r.source}>
                <Citation source={r.source}>{r.publisher}</Citation>
                <p>
                  {typeof r.rating === "number" ? (
                    <>
                      <Star size={16} /> <strong>{r.rating} / 5</strong> ·{" "}
                      {r.count?.toLocaleString()} ratings or reviews
                    </>
                  ) : (
                    <Unknown detail="rating and count" />
                  )}
                </p>
                <p>
                  {r.observation || (
                    <Unknown detail="customer feedback themes" />
                  )}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p>
            <Unknown detail="no matched customer review evidence in this report" />
          </p>
        )}
      </article>
      <article className="brief-section" id="website-opportunities">
        <h3>
          <Compass />
          Gaps &amp; website opportunities
        </h3>
        <p className="section-caption">
          Use these suggestions to plan the first conversation. Confirm each gap
          with the owner.
        </p>
        <div className="opportunity-grid">
          {opportunities.map((o) => (
            <section key={o.feature}>
              <h4>{o.feature}</h4>
              <p>{o.reason}</p>
              <p className="benefit">
                <Check size={15} />
                {o.benefit}
              </p>
              <details>
                <summary>Ask the owner</summary>
                <p>{o.question}</p>
              </details>
            </section>
          ))}
        </div>
        <button className="textbtn" onClick={openDemo}>
          Create a concept <ArrowUpRight size={15} />
        </button>
      </article>
      <article className="brief-section" id="nearby-comparisons">
        <h3>
          <MapPinned />
          Nearby comparisons
        </h3>
        <p className="section-caption">
          {brief ? "Up to 5 km" : "Within 2 km"} · Place categories matching{" "}
          {brief?.peerBasis || p.category}. Confirm overlapping services before
          treating a business as a competitor.
        </p>
        {comparisons.length ? (
          <div className="comparison-list">
            {comparisons.map((x) => (
              <div key={x.name}>
                <span>
                  <strong>{x.name}</strong>
                  <small>
                    {x.category} · {x.address}
                  </small>
                </span>
                <span className="distance">{x.km.toFixed(1)} km</span>
                {x.website ? (
                  <Citation source={x.website}>Visit website</Citation>
                ) : (
                  <span className="unavailable">Website unavailable</span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <Unknown detail="no nearby comparison in the selected categories" />
        )}
      </article>
      <details
        className="brief-sources"
        id="research-sources"
        open={!brief && !!report}
      >
        <summary>
          Sources &amp; collection notes{" "}
          <span>{evidence.length} web sources</span>
        </summary>
        <p>Place record · {addressSource}</p>
        {evidence.map((s, i) => (
          <div key={i}>
            <Citation source={s.url}>{s.title}</Citation>
            {s.excerpt && <p>{s.excerpt}</p>}
          </div>
        ))}
        {brief?.notices.map((n) => (
          <p key={n}>{n}</p>
        ))}
      </details>
    </section>
  );
}
