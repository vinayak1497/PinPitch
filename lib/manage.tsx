import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { stages, Props, Lead, Profile, classify } from "./domain";
import { toast } from "sonner";
import {
  DndContext,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { BarChart, Bar, ResponsiveContainer, XAxis, Tooltip } from "recharts";
import { loadGIS, enabled, reply, book } from "./workspace";
function Tile({ l, select }: { l: Lead; select: () => void }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: l.place.id,
  });
  return (
    <button
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={select}
      style={
        transform
          ? {
              transform:
                "translate(" + transform.x + "px," + transform.y + "px)",
              zIndex: 5,
              position: "relative",
            }
          : {}
      }
      className="panel tile"
    >
      <h3>{l.place.name}</h3>
      <p>{l.place.category}</p>
      {l.follow && <span className="tag">Follow up · {l.follow}</span>}
    </button>
  );
}
function Lane({
  stage,
  list,
  select,
}: {
  stage: string;
  list: Lead[];
  select: (s: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  return (
    <div ref={setNodeRef} className={"lane " + (isOver ? "current" : "")}>
      <b>
        {stage} · {list.length}
      </b>
      {list.map((l) => (
        <Tile key={l.place.id} l={l} select={() => select(l.place.id)} />
      ))}
    </div>
  );
}
export function Manage({
  page,
  data,
  write,
  save,
  sample,
  nav,
}: Props & { page: string }) {
  const list = Object.values(data.leads),
    [selected, set] = useState(""),
    l = data.leads[selected],
    [response, answer] = useState(""),
    [when, time] = useState(""),
    [query, filter] = useState("");
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 7 } }),
  );
  const { register, handleSubmit } = useForm<Profile>({
    defaultValues: data.profile,
  });
  const google = enabled && !sample;
  useEffect(() => {
    if (google) loadGIS();
  }, [google]);
  const used = list.filter((x) =>
    page === "meetings" ? x.meeting : page === "demos" ? x.demo : true,
  );
  const title =
    (
      {
        analytics: "Analytics",
        demos: "My demos",
        meetings: "Meetings",
        settings: "Settings",
      } as Record<string, string>
    )[page] || "Pipeline";
  function patch(v: Partial<Lead>) {
    save(l.place, v);
  }
  function outcome(text: string) {
    if (!text) return toast.info("No reply found");
    const intent = classify(text);
    if (confirm("Suggested stage: " + intent + ". Apply?")) {
      patch({
        stage: intent,
        history: ["Reply · " + intent, ...(l.history || [])],
        ...(intent === "Do not contact" ? { follow: "" } : {}),
      });
      answer("");
    }
  }
  async function schedule() {
    const date = new Date(when);
    if (!(date.getTime() > Date.now()))
      return toast.error("Choose a future date and time");
    try {
      let event;
      if (google) {
        if (
          !confirm(
            "Create a 30-minute Calendar event" +
              (l.place.email ? " and invite " + l.place.email : "") +
              "?",
          )
        )
          return;
        event = await book(l.place.name, date, l.place.email);
      }
      patch({
        stage: "Meeting booked",
        meeting: date.toISOString(),
        eventId: event?.id,
        meetUrl: event?.hangoutLink || event?.htmlLink,
      });
      set("");
      nav("/meetings");
    } catch {
      toast.error(
        "Calendar request failed. Check your calendar before retrying.",
      );
    }
  }
  if (page === "settings")
    return (
      <form
        className="stack panel"
        onSubmit={handleSubmit((profile) => {
          write({ ...data, profile });
          toast.success("Profile updated");
        })}
      >
        <h1>Settings</h1>
        {(["name", "email", "portfolio", "skills"] as const).map((k, i) => (
          <label key={k}>
            {
              [
                "Name",
                "Contact email",
                "Portfolio link",
                "Preferred categories (comma separated)",
              ][i]
            }
            <input {...register(k)} />
          </label>
        ))}
        <label>
          Pitch language
          <select {...register("language")}>
            {["English", "Hindi", "Marathi", "Hinglish"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <p>
          Google Workspace ·{" "}
          {google ? "Permission requested on each action" : "Disabled"}
        </p>
        <button className="btn">Save settings</button>
        {sample && (
          <button
            type="button"
            onClick={() => {
              if (confirm("Clear sample leads and settings?")) {
                localStorage.removeItem("pinpitch-v1");
                location.reload();
              }
            }}
          >
            Reset sample
          </button>
        )}
      </form>
    );
  if (page === "analytics") {
    const won = list.filter((l) => l.stage === "Won");
    const contacted = list.filter((l) =>
      l.history?.some((entry) => / · (Email|Call|WhatsApp)$/.test(entry)),
    );
    const replied = contacted.filter((l) =>
      l.history?.some((entry) => entry.startsWith("Reply · ")),
    );
    const interested = replied.filter((l) =>
      l.history?.includes("Reply · Interested"),
    );
    const percent = (a: number, b: number) =>
      b ? Math.round((100 * a) / b) + "%" : "—";
    const revenue = (leads: Lead[]) =>
      "₹" +
      leads
        .reduce((sum, lead) => sum + (lead.value || 0), 0)
        .toLocaleString("en-IN");
    return (
      <div className="stack">
        <h1>Analytics</h1>
        <div className="cols">
          {Object.entries({
            Leads: list.length,
            Demos: list.filter((l) => l.demo).length,
            Meetings: list.filter((l) => l.meeting).length,
            "Won revenue": revenue(won),
            "Logged outreach": contacted.length,
            "Reply rate": percent(replied.length, contacted.length),
            "Positive replies / replies": percent(
              interested.length,
              replied.length,
            ),
            "Saved leads won": percent(won.length, list.length),
            "Open pipeline value": revenue(
              list.filter(
                (l) => !["Won", "Lost", "Do not contact"].includes(l.stage),
              ),
            ),
          }).map(([k, v]) => (
            <div className="panel" key={k}>
              <p>{k}</p>
              <h2>{v}</h2>
            </div>
          ))}
        </div>
        <div className="panel">
          <h2>Leads by stage</h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart
              data={stages.map((stage) => ({
                stage,
                count: list.filter((x) => x.stage === stage).length,
              }))}
            >
              <XAxis dataKey="stage" fontSize={11} />
              <Tooltip />
              <Bar dataKey="count" fill="#255ed7" radius={6} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }
  return (
    <div className="stack">
      <div className="between">
        <h1>{title}</h1>
        <button className="btn" onClick={() => nav("/discover")}>
          Discover leads
        </button>
      </div>
      {!used.length ? (
        <div className="panel stack">
          <h2>
            {page === "meetings"
              ? "No meetings scheduled"
              : page === "demos"
                ? "No concepts yet"
                : "Start your pipeline"}
          </h2>
          <p>
            {page === "meetings"
              ? "Select a saved lead in Pipeline to schedule a call."
              : "Open a business to save it and prepare a website concept."}
          </p>
          <button
            className="textbtn"
            onClick={() => nav(page === "meetings" ? "/pipeline" : "/discover")}
          >
            {page === "meetings" ? "Open pipeline" : "Browse businesses"} →
          </button>
        </div>
      ) : page === "pipeline" ? (
        <>
          <input
            placeholder="Search saved leads"
            value={query}
            onChange={(e) => filter(e.target.value)}
          />
          <DndContext
            sensors={sensors}
            onDragEnd={({ active, over }) => {
              if (over && stages.includes(String(over.id))) {
                const a = data.leads[active.id];
                if (a.stage === "Do not contact") return;
                save(a.place, {
                  stage: String(over.id),
                  follow: over.id === "Do not contact" ? "" : a.follow,
                });
              }
            }}
          >
            <div className="board">
              {stages.map((stage) => (
                <Lane
                  key={stage}
                  stage={stage}
                  list={list.filter(
                    (x) =>
                      x.stage === stage &&
                      x.place.name.toLowerCase().includes(query.toLowerCase()),
                  )}
                  select={(s) => {
                    set(s);
                    answer("");
                    time("");
                  }}
                />
              ))}
            </div>
          </DndContext>
        </>
      ) : (
        <div className="cols">
          {used
            .sort((a, b) => (a.meeting || "").localeCompare(b.meeting || ""))
            .map((a) => (
              <div className="panel stack" key={a.place.id}>
                <h2>{a.place.name}</h2>
                {page === "meetings" ? (
                  <>
                    <p>{new Date(a.meeting!).toLocaleString()}</p>
                    {a.meetUrl &&
                      /^https:\/\/(meet|calendar|www)\.google\.com\//.test(
                        a.meetUrl,
                      ) && (
                        <a className="textbtn" href={a.meetUrl}>
                          Open Google event
                        </a>
                      )}
                    <button
                      className="textbtn"
                      onClick={() => nav("/leads/" + a.place.id)}
                    >
                      View profile →
                    </button>
                  </>
                ) : (
                  <>
                    <p>{a.demo?.headline}</p>
                    {a.demo?.slug && (
                      <a href={"/demo/" + a.demo.slug} target="_blank">
                        Preview · expires{" "}
                        {new Date(a.demo.expiry!).toLocaleDateString()}
                      </a>
                    )}
                    <button
                      className="textbtn"
                      onClick={() => nav("/leads/" + a.place.id + "/demo")}
                    >
                      Edit concept →
                    </button>
                  </>
                )}
              </div>
            ))}
        </div>
      )}
      {l && (
        <div className="shade" onClick={() => set("")}>
          <div className="drawer stack" onClick={(e) => e.stopPropagation()}>
            <div className="between">
              <h2>{l.place.name}</h2>
              <button onClick={() => set("")}>Close ×</button>
            </div>
            <button
              className="textbtn"
              onClick={() => nav("/leads/" + selected)}
            >
              View profile →
            </button>
            <label>
              Stage
              <select
                value={l.stage}
                onChange={(e) =>
                  patch({
                    stage: e.target.value,
                    ...(e.target.value === "Do not contact"
                      ? { follow: "" }
                      : {}),
                  })
                }
              >
                {stages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Notes
              <textarea
                defaultValue={l.notes}
                onBlur={(e) => patch({ notes: e.target.value })}
              />
            </label>
            <label>
              Project value (₹)
              <input
                type="number"
                min="0"
                defaultValue={l.value}
                onBlur={(e) => patch({ value: Math.max(0, +e.target.value) })}
              />
            </label>
            {l.stage !== "Do not contact" && (
              <>
                <label>
                  Follow up
                  <input
                    type="date"
                    value={l.follow || ""}
                    onChange={(e) => patch({ follow: e.target.value })}
                  />
                </label>
                <label>
                  Reply · processed on this device
                  <textarea
                    value={response}
                    onChange={(e) => answer(e.target.value)}
                  />
                </label>
                <button
                  className="btn outline"
                  onClick={() => outcome(response)}
                >
                  Classify reply
                </button>
                {sample && (
                  <button
                    className="textbtn"
                    onClick={() => answer("Sounds good, let’s arrange a call.")}
                  >
                    Simulate positive reply
                  </button>
                )}
                {google && l.thread && (
                  <button
                    onClick={() =>
                      reply(l.thread!)
                        .then((x) =>
                          x ? answer(x) : toast.info("No reply yet"),
                        )
                        .catch(() => toast.error("Gmail unavailable"))
                    }
                  >
                    Check replies
                  </button>
                )}
                {!l.eventId && (
                  <>
                    <label>
                      Agreed meeting time · local
                      <input
                        type="datetime-local"
                        value={when}
                        onChange={(e) => time(e.target.value)}
                      />
                    </label>
                    <button className="btn" onClick={schedule}>
                      {google
                        ? "Create Google Meet"
                        : sample
                          ? "Simulate booking"
                          : "Record meeting"}
                    </button>
                  </>
                )}
              </>
            )}
            {l.history?.map((x, i) => (
              <p key={i}>{x}</p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
