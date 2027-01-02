// Shared campus networks and server-rendered website requests need larger
// budgets than invitations or exports. Never create keys from arbitrary slugs.
const perMinute = {
  schedule: 600, gallery: 240, insights: 90, visit: 180,
  submit: 60, publicUpload: 60, upload: 90, invite: 12,
  export: 30, read: 240, write: 90,
};

export function requestGroup(path: string, method: string): keyof typeof perMinute {
  const write = method !== "GET" && method !== "HEAD";
  if (path === "/api/public/events") return "schedule";
  if (path === "/api/public/upload") return "publicUpload";
  if (path === "/api/upload") return "upload";
  if (/^\/api\/public\/forms\/[^/]+$/.test(path)) return "submit";
  if (path.endsWith("/export")) return "export";
  if (path.endsWith("/insights")) return "insights";
  if (path.endsWith("/gallery")) return "gallery";
  if (path.endsWith("/visit")) return "visit";
  if (method === "POST" && (path === "/api/team" || path.endsWith("/admins"))) return "invite";
  return write ? "write" : "read";
}

const local = new Map<string, number>();
let minute = -1;
let retryStoreAt = 0;

export function localLimit(key: string, limit: number, now: number) {
  const window = Math.floor(now / 60000);
  if (window !== minute) {
    local.clear();
    minute = window;
  }
  const hits = local.get(key) ?? 0;
  if (hits >= limit || (!hits && local.size >= 20000)) return 60 - Math.floor(now / 1000) % 60;
  local.set(key, hits + 1);
  return 0;
}

async function sharedLimit(key: string, limit: number, now: number) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) throw new Error("Missing rate limit store");
  const bytes = new TextEncoder().encode(Math.floor(now / 86400000) + ":" + key);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const bucket = Array.from(hash, v => v.toString(16).padStart(2, "0")).join("");
  const headers = new Headers({ apikey: secret, "Content-Type": "application/json" });
  if (!secret.startsWith("sb_secret_")) headers.set("Authorization", "Bearer " + secret);
  const res = await fetch(new URL("/rest/v1/rpc/consume_portal_request", url), {
    method: "POST", headers, body: JSON.stringify({ p_bucket: bucket, p_limit: limit }),
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(1500),
  });
  if (!res.ok) throw new Error("Rate limit store unavailable");
  const seconds = await res.json();
  if (!Number.isInteger(seconds) || seconds < 0 || seconds > 60) throw new Error("Invalid rate limit result");
  return seconds as number;
}

export async function checkApiRequest(request: Request, pathname: string) {
  const path = pathname.replace(/\/+$/, "");
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (path.startsWith("/api/public/events")) headers.set("Access-Control-Allow-Origin", "*");
  const reject = (status: number, error: string) => Response.json({ error }, { status, headers });
  if (request.method === "OPTIONS") return;
  const write = !["GET", "HEAD"].includes(request.method);
  const origin = request.headers.get("origin");
  // Next can normalize a loopback URL to localhost. The Host header retains
  // the authority actually used by the browser (including its port).
  const url = new URL(request.url);
  const expected = url.protocol + "//" + (request.headers.get("host") || url.host);
  if (write && !path.startsWith("/api/public/") && (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    (origin && origin !== expected)
  )) return reject(403, "Request origin not allowed.");

  const group = requestGroup(path, request.method);
  const upload = group === "upload" || group === "publicUpload";
  const max = upload ? 11 * 1024 * 1024 : 1024 * 1024;
  if (write && Number(request.headers.get("content-length")) > max) {
    return reject(413, "Request too large. Please reduce its size and try again.");
  }

  // Only trust the platform-provided address on Vercel. Local development
  // uses one shared bucket per operation rather than trusting client headers.
  const vercel = process.env.VERCEL === "1";
  const client = vercel ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() : null;
  const key = group + ":" + (client || "local");
  const now = Date.now();
  const limit = perMinute[group];
  let retry = localLimit(key, limit, now);
  if (!retry && now >= retryStoreAt && (vercel || process.env.PORTAL_SHARED_LIMITS === "1")) {
    try {
      retry = await sharedLimit(key, limit, now);
    } catch {
      // Keep registrations available with the bounded per-instance limit.
      retryStoreAt = now + 30000;
      console.warn("Shared API limits unavailable. Using per-instance counters for 30 seconds.");
    }
  }
  if (retry) {
    headers.set("Retry-After", String(retry));
    return reject(429, "Too many requests. Try again in " + retry + " seconds.");
  }
}
