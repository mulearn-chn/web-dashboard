import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { checkApiRequest } from "@/lib/api-limit";
import { RESERVED_SUBDOMAINS } from "@/lib/types";

function extractSubdomain(hostHeader: string | null): string | null {
  if (!hostHeader) return null;
  const host = hostHeader.split(":")[0].toLowerCase();

  // Local development support: e.g. buildwithai.localhost:3001
  if (host.endsWith(".localhost")) {
    const sub = host.slice(0, -".localhost".length);
    if (sub && !sub.includes(".") && !RESERVED_SUBDOMAINS.has(sub)) {
      return sub;
    }
    return null;
  }

  const configuredRoot = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "")
    .split(":")[0]
    .toLowerCase()
    .trim();

  if (!configuredRoot || configuredRoot === "localhost" || host === configuredRoot) {
    return null;
  }

  // On *.vercel.app preview domains, fall back to /f/<slug> paths unless a custom root domain is configured
  if (host.endsWith(".vercel.app")) {
    return null;
  }

  if (host.endsWith(`.${configuredRoot}`)) {
    const sub = host.slice(0, -(configuredRoot.length + 1));
    if (sub && !sub.includes(".") && !RESERVED_SUBDOMAINS.has(sub)) {
      return sub;
    }
  }

  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/")) {
    const blocked = await checkApiRequest(request, pathname);
    if (blocked) return blocked;
    const response = NextResponse.next();
    response.headers.set("Cache-Control", pathname.startsWith("/api/public/") ? "no-store" : "private, no-store");
    return response;
  }

  // Never rewrite static internals
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon")
  ) {
    return NextResponse.next();
  }

  const subdomain = extractSubdomain(request.headers.get("host"));
  if (subdomain && !pathname.startsWith("/f/")) {
    const url = request.nextUrl.clone();
    url.pathname = `/f/${subdomain}${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url);
  }

  if (pathname !== "/" && !pathname.startsWith("/dashboard")) return NextResponse.next();

  // Keep Supabase auth session cookies fresh on portal routes
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!supabaseUrl || !supabaseAnonKey || !/^https?:\/\//i.test(supabaseUrl)) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: CookieOptions }>) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  // Only refresh expiring cookies here. Never authorize from session data.
  // Protected pages and API handlers verify the user with getUser() in lib/auth.
  await supabase.auth.getSession();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
