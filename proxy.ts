import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Keeps the Supabase session cookie fresh and guards the app.
 * Runs only on auth-related paths, so the landing page stays fully static.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response; // auth not configured yet

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getClaims() verifies the JWT; don't trust an unverified session for redirects.
  const { data } = await supabase.auth.getClaims();
  const signedIn = !!data?.claims;
  const path = request.nextUrl.pathname;

  const redirect = (to: string) => {
    const r = NextResponse.redirect(new URL(to, request.url));
    response.cookies.getAll().forEach((c) => r.cookies.set(c)); // keep refreshed cookies
    return r;
  };

  if (path.startsWith("/app") && !signedIn) {
    return redirect(`/login?next=${encodeURIComponent(path + request.nextUrl.search)}`);
  }
  if ((path === "/login" || path === "/signup") && signedIn) return redirect("/app");

  return response;
}

export const config = {
  matcher: ["/app/:path*", "/login", "/signup", "/auth/:path*", "/api/auth/:path*"],
};
