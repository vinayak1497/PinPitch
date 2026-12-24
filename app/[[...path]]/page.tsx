"use client";
import { z } from "zod";
import { Suspense, useEffect, useState, useRef } from "react";
import { useSearchParams, usePathname } from "next/navigation";
import { Home, Logo } from "@/lib/home";
import { live, db } from "@/lib/db";
import { blank, Workspace, Lead, Place } from "@/lib/domain";
import {
  Compass,
  Columns3,
  PanelsTopLeft,
  CalendarDays,
  ChartSpline,
  Settings,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { Explore, Detail, Site } from "@/lib/screens";
import { Manage } from "@/lib/manage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { motion } from "motion/react";
import { DropdownMenu } from "radix-ui";
import { CircleUserRound, ChevronDown } from "lucide-react";
import { returnPath } from "@/lib/return-path";
function go(path: string) {
  window.history.pushState(null, "", path);
  window.scrollTo(0, 0);
}
export default function Page() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: 60000 } },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <Suspense>
        <Mode />
      </Suspense>
    </QueryClientProvider>
  );
}
function Mode() {
  return <Shell key={usePathname().startsWith("/sample") ? "demo" : "main"} />;
}
function Shell() {
  const path = usePathname(),
    q = useSearchParams();
  const sample = path.startsWith("/sample") || !live;
  const [uid, user] = useState(""),
    [loaded, ready] = useState(false),
    [data, setData] = useState<Workspace>(blank);
  const old = useRef(blank);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      let w = blank,
        id = "";
      if (sample) {
        w =
          JSON.parse(localStorage.getItem("pinpitch-v1") || "null") ||
          structuredClone(blank);
      } else {
        const c = db();
        id = (await c.auth.getUser()).data.user?.id || "";
        if (id) {
          const result = await c.rpc("freelancer_workspace");
          if (result.error) throw result.error;
          w = {
            profile: { ...blank.profile, ...result.data.profile },
            leads: result.data.leads,
          };
        }
      }
      if (!cancelled) {
        user(id);
        old.current = w;
        setData(w);
        ready(true);
      }
    }
    load().catch(() =>
      toast.error("Workspace unavailable. Check your database setup."),
    );
    return () => {
      cancelled = true;
    };
  }, [sample]);
  const queue = useRef(Promise.resolve());
  function nav(route: string) {
    if (route === "/auth") {
      go("/auth?next=" + encodeURIComponent(path + window.location.search));
      return;
    }
    go((path.startsWith("/sample") ? "/sample" : "") + route);
  }
  function persist(
    next: Workspace,
    sync: () => PromiseLike<{ error: unknown }>,
  ) {
    if (!sample && !uid) {
      nav("/auth");
      return;
    }
    old.current = next;
    setData(next);
    if (sample) localStorage.setItem("pinpitch-v1", JSON.stringify(next));
    else
      queue.current = queue.current
        .then(async () => {
          const { error } = await sync();
          if (error) throw error;
        })
        .catch(() => {
          toast.error("Changes could not sync. Retry before leaving.");
        });
  }
  function write(next: Workspace) {
    persist(next, () =>
      db().from("profiles").upsert({ owner: uid, details: next.profile }),
    );
  }
  function save(p: Place, patch: Partial<Lead>) {
    const w = old.current,
      prev = w.leads[p.id];
    const item = { ...prev, stage: prev?.stage || "Saved", place: p, ...patch };
    const { history, ...fields } = patch;
    const changes = history?.length
      ? { ...fields, activity: history[0] }
      : fields;
    persist({ ...w, leads: { ...w.leads, [p.id]: item } }, () =>
      db().rpc("update_lead", { pid: p.id, changes }),
    );
  }
  const route = path.replace(/^\/sample/, "") || "/discover";
  const [page, id, sub] = route.slice(1).split("/");
  const props = { sample, uid, data, nav, save, write };
  if (path === "/")
    return (
      <Home
        go={go}
        start={(location, category, radius) =>
          go("/discover?" + new URLSearchParams({ location, category, radius }))
        }
      />
    );
  if (page === "demo") return <Published slug={id} />;
  if (page === "auth")
    return (
      <div className="auth">
        <Logo />
        <section className="panel stack">
          <h1>Welcome to PinPitch</h1>
          <p>
            Save leads, website concepts and follow-ups in your own workspace.
          </p>
          {q.has("error") && (
            <p>Sign-in failed. Check your callback settings.</p>
          )}
          {live ? (
            <button
              className="btn"
              onClick={async () => {
                if (uid) {
                  go(returnPath(q.get("next")));
                  return;
                }
                const { error } = await db().auth.signInWithOAuth({
                  provider: "google",
                  options: {
                    redirectTo:
                      location.origin +
                      "/auth/callback?next=" +
                      encodeURIComponent(returnPath(q.get("next"))),
                  },
                });
                if (error) toast.error(error.message);
              }}
            >
              {uid ? "Open workspace" : "Continue with Google"}
            </button>
          ) : (
            <p>
              Google sign-in is available when Supabase is connected. Explore
              the sample workspace on this device.
            </p>
          )}
          <button className="btn outline" onClick={() => go("/sample")}>
            Try the sample <ArrowRight />
          </button>
        </section>
      </div>
    );
  const links = [
    ["discover", "Discover", Compass],
    ["pipeline", "Pipeline", Columns3],
    ["demos", "My demos", PanelsTopLeft],
    ["meetings", "Meetings", CalendarDays],
    ["analytics", "Analytics", ChartSpline],
  ] as const;
  return (
    <div className="workspace">
      <aside>
        <Logo />
        <div className="links">
          {links.map(([url, label, Icon]) => (
            <button
              key={url}
              className={
                (page === "leads" ? "discover" : page) === url ? "current" : ""
              }
              onClick={() => nav("/" + url)}
            >
              <Icon />
              {label}
            </button>
          ))}
        </div>
      </aside>
      <main>
        <header className="bar">
          <b>
            {sample
              ? "Sample workspace · Fictional leads"
              : uid
                ? "Freelancer workspace"
                : "Guest workspace"}
          </b>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger
              className="account-trigger"
              aria-label="Freelancer account"
            >
              <CircleUserRound size={18} />
              {data.profile.name || "Freelancer"}
              <ChevronDown size={14} />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                className="account-menu"
                align="end"
                sideOffset={8}
              >
                <DropdownMenu.Item onSelect={() => nav("/settings")}>
                  <Settings size={16} /> Profile &amp; settings
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={async () => {
                    if (uid) {
                      await queue.current;
                      const { error } = await db().auth.signOut();
                      if (error) {
                        toast.error("Sign-out failed. Try again.");
                        return;
                      }
                      user("");
                      setData(blank);
                      old.current = blank;
                      go("/");
                    } else if (sample) go("/");
                    else nav("/auth");
                  }}
                >
                  {uid ? "Sign out" : sample ? "Exit demo" : "Sign in"}
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </header>
        <motion.div
          key={route}
          initial={{ opacity: 0.3, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="pad"
        >
          {!loaded ? (
            <p>Opening workspace…</p>
          ) : page === "discover" ? (
            <Explore {...props} />
          ) : page === "leads" ? (
            <Detail {...props} id={id} editor={sub === "demo"} />
          ) : !uid && !sample ? (
            <button className="btn" onClick={() => go("/auth")}>
              Sign in to continue
            </button>
          ) : (
            <Manage {...props} page={page} />
          )}
        </motion.div>
      </main>
    </div>
  );
}
const previewSchema = z.object({
  place: z.object({ name: z.string(), address: z.string() }),
  demo: z.object({
    theme: z.enum(["sky", "peach", "sage"]),
    headline: z.string(),
    body: z.string(),
    items: z.array(z.string()).max(8),
  }),
});
function Published({ slug }: { slug: string }) {
  const [site, set] = useState<
    z.infer<typeof previewSchema> | null | undefined
  >();
  useEffect(() => {
    async function read() {
      if (slug.startsWith("sample-")) {
        const w: Workspace =
          JSON.parse(localStorage.getItem("pinpitch-v1") || "null") || blank;
        const lead = Object.values(w.leads).find((l) => l.demo?.slug === slug);
        if (lead?.demo && Date.parse(lead.demo.expiry!) > Date.now()) {
          lead.demo.views = (lead.demo.views || 0) + 1;
          localStorage.setItem("pinpitch-v1", JSON.stringify(w));
          return previewSchema.parse({ place: lead.place, demo: lead.demo });
        }
        return null;
      }
      if (live)
        return previewSchema.parse(
          (await db().rpc("read_demo", { token: slug })).data,
        );
      return null;
    }
    read()
      .then(set)
      .catch(() => set(null));
  }, [slug]);
  return (
    <div className="published">
      <header className="bar">
        <Logo />
        Unofficial concept · Preview only
      </header>
      {site ? (
        <Site {...site} />
      ) : (
        <div className="pad">
          {site === undefined
            ? "Loading…"
            : "This concept is unavailable or expired."}
        </div>
      )}
    </div>
  );
}
