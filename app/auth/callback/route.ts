import { NextResponse } from "next/server";
import { safeNext } from "@/lib/auth/phone";
import { createClient } from "@/lib/supabase/server";

/** Google OAuth lands here with ?code=…; swap it for a session cookie. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));

  if (code) {
    const { error } = await (await createClient()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL("/login?error=oauth", url.origin));
}
