import { z } from "zod";
export const enabled =
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
  process.env.NEXT_PUBLIC_ENABLE_WORKSPACE === "true" &&
  !!process.env.NEXT_PUBLIC_GOOGLE_WORKSPACE_CLIENT_ID;
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (args: object) => { requestAccessToken: () => void };
        };
      };
    };
  }
}
export function loadGIS() {
  if (enabled && !document.querySelector("#gis")) {
    const script = document.createElement("script");
    script.id = "gis";
    script.src = "https://accounts.google.com/gsi/client";
    document.head.append(script);
  }
}
function token(scope: string) {
  return new Promise<string>((resolve, reject) => {
    if (!enabled || !window.google) return reject();
    window.google.accounts.oauth2
      .initTokenClient({
        client_id: process.env.NEXT_PUBLIC_GOOGLE_WORKSPACE_CLIENT_ID,
        scope: "https://www.googleapis.com/auth/" + scope,
        include_granted_scopes: false,
        callback: (r: { access_token: string }) =>
          r.access_token ? resolve(r.access_token) : reject(),
        error_callback: reject,
      })
      .requestAccessToken();
  });
}
async function request(scope: string, path: string, body?: object) {
  const access = await token(scope);
  const r = await fetch("https://www.googleapis.com/" + path, {
    headers: {
      Authorization: "Bearer " + access,
      "Content-Type": "application/json",
    },
    method: body ? "POST" : "GET",
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error();
  return r.json();
}
export async function sendMail(to: string, subject: string, text: string) {
  z.email().parse(to);
  const enc = (s: string) =>
    btoa(
      Array.from(new TextEncoder().encode(s), (x) =>
        String.fromCharCode(x),
      ).join(""),
    );
  const raw = enc(
    "To: " +
      to +
      "\r\nSubject: =?UTF-8?B?" +
      enc(subject) +
      "?=\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n" +
      text,
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  return (
    await request("gmail.send", "gmail/v1/users/me/messages/send", { raw })
  ).threadId as string;
}
sendMail.enabled = enabled;
export async function reply(id: string) {
  const messages = (
    await request(
      "gmail.readonly",
      "gmail/v1/users/me/threads/" + encodeURIComponent(id) + "?format=full",
    )
  ).messages;
  return messages
    .filter(
      (m: { labelIds: string[] }) =>
        !m.labelIds.includes("SENT") && !m.labelIds.includes("DRAFT"),
    )
    .at(-1)?.snippet as string | undefined;
}
export async function book(name: string, date: Date, email?: string) {
  const time = (offset: number) => ({
    dateTime: new Date(+date + offset).toISOString(),
  });
  return request(
    "calendar.events.owned",
    "calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all",
    {
      summary: "Website discussion · " + name,
      start: time(0),
      end: time(1800000),
      attendees: email ? [{ email: z.email().parse(email) }] : [],
      conferenceData: {
        createRequest: {
          requestId: crypto.randomUUID(),
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      },
    },
  );
}
