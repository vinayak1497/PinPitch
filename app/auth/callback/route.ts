import { live } from "@/lib/db";
import { server } from "@/lib/server";
import { NextResponse } from "next/server";
import { returnPath } from "@/lib/return-path";
export async function GET(req: Request) {
  const url = new URL(req.url),
    code = url.searchParams.get("code");
  if (
    live &&
    code &&
    !(await (await server()).auth.exchangeCodeForSession(code)).error
  )
    return NextResponse.redirect(
      new URL(returnPath(url.searchParams.get("next")), url),
    );
  return NextResponse.redirect(new URL("/auth?error=1", url));
}
