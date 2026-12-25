import { server } from "@/lib/server";
import { collectResearch } from "@/lib/research-providers";
import { z } from "zod";
export const maxDuration = 60;
export async function POST(req: Request) {
  const fail = (status: number) =>
    Response.json({ error: "Research unavailable" }, { status });
  if (
    process.env.NEXT_PUBLIC_APP_MODE !== "live" ||
    req.headers.get("origin") !== new URL(req.url).origin
  )
    return fail(403);
  const client = await server();
  if (!(await client.auth.getUser()).data.user) return fail(401);
  const input = z
    .object({ id: z.string().min(1).max(100) })
    .safeParse(await req.json().catch(() => null));
  if (!input.success) return fail(400);
  const result = await client
    .from("places")
    .select(
      "id,name,address,category,lat,lng,phone,email,social,website,source",
    )
    .eq("id", input.data.id)
    .maybeSingle();
  if (result.error) return fail(503);
  if (!result.data) return fail(404);
  const p = result.data;
  const report = await collectResearch(p, {
    async reserve(kind) {
      const configured =
        kind === "ai"
          ? process.env.AI_MAX_REQUESTS_PER_DAY
          : process.env.TAVILY_MAX_REQUESTS_PER_DAY;
      const { data } = await client.rpc("reserve_request", {
        kind,
        cap: Number(configured || (kind === "ai" ? 20 : 25)),
      });
      return data === true;
    },
    async peers(categories) {
      const matches = await Promise.all(
        categories.map((cat) =>
          client
            .rpc("nearby", { lat0: p.lat, lng0: p.lng, km: 5, cat })
            .select("id,name,address,lat,lng,category,website")
            .limit(30),
        ),
      );
      if (matches.every((x) => x.error)) throw Error("Nearby lookup failed");
      return matches.flatMap((x) => x.data || []);
    },
  });
  return Response.json(report, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
