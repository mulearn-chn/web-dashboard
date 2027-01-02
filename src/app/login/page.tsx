"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Image as ImageIcon,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { MulearnLogo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";

const FEATURES = [
  {
    icon: CalendarDays,
    title: "Events & posters",
    copy: "Publish events, upload posters, and keep the archive in sync.",
  },
  {
    icon: FileSpreadsheet,
    title: "RSVP forms",
    copy: "Build fully custom forms with file uploads and collect registrations without code.",
  },
  {
    icon: ImageIcon,
    title: "Media library",
    copy: "Every poster and attachment is stored as a secure link, ready for the site.",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reason = params.get("error");
    if (reason === "config") {
      setNotice(
        "Portal is not configured yet. Add the Supabase environment variables in .env.local."
      );
    } else if (reason === "db") {
      setNotice(
        "We could not check your membership. Please try again or contact your chapter admin."
      );
    } else if (reason === "no-member") {
      setNotice(
        "You're signed in, but this email is not on the portal team yet. Ask an admin to add you to portal_members."
      );
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        setError(signInError.status === 429
          ? "Too many sign-in attempts. Please wait before trying again."
          : "Could not sign in. Check your email and password or contact your chapter admin.");
        return;
      }
      router.replace("/dashboard");
    } catch {
      setError("Sign-in is unavailable. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="portal-atmosphere relative flex min-h-[100svh] flex-col overflow-x-hidden bg-[var(--bg)]">
      {/* Top bar */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1240px] items-center justify-between px-4 py-4 sm:px-8 sm:py-5">
        <Link href="/login" className="flex min-w-0 items-center gap-2.5" aria-label="µLearn CHN Portal">
          <MulearnLogo variant="color" className="h-6 w-auto shrink-0 sm:h-8" />
          <span className="hidden items-center gap-2.5 sm:flex">
            <span className="h-6 w-px bg-[var(--line)]" aria-hidden="true" />
            <span className="flex flex-col leading-none">
              <span className="font-display text-[11px] font-semibold tracking-[0.28em] text-[var(--ink)]">
                CHN
              </span>
              <span className="mt-1 text-[9px] uppercase tracking-[0.2em] text-[var(--ink-muted)]">
                Portal
              </span>
            </span>
          </span>
        </Link>
        <div className="flex items-center gap-2.5">
          <a
            href={
              process.env.NEXT_PUBLIC_MAIN_SITE_URL ||
              "https://mulearn-chn-v2.vercel.app"
            }
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--bg-elev)] px-4 py-2.5 text-[12px] font-semibold text-[var(--ink-muted)] transition-all duration-300 hover:border-[var(--line-strong)] hover:text-[var(--brand)] sm:inline-flex"
          >
            Main site
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          <ThemeToggle />
        </div>
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-[1240px] flex-1 items-start gap-8 px-4 pb-12 pt-4 sm:px-8 lg:grid-cols-[1.02fr_0.98fr] lg:gap-x-16 lg:gap-y-8 lg:pb-20 lg:pt-10">
        {/* Hero intro (top on mobile, top-left on desktop) */}
        <section className="portal-rise order-1 min-w-0 max-w-[560px] lg:col-start-1 lg:row-start-1 lg:self-end">
          <div className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--bg-elev)] px-3.5 py-2 shadow-[0_4px_16px_rgba(18,19,26,0.04)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand)]" aria-hidden="true" />
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--ink-muted)]">
              <span className="normal-case"><span className="font-[system-ui,sans-serif]">µ</span>Learn</span> CHN &middot; Team access
            </p>
          </div>

          <h1 className="font-display text-[clamp(32px,5vw,56px)] font-semibold leading-[1.02] tracking-[-0.04em] text-[var(--ink)]">
            One calm control room for the chapter.
          </h1>
          <p className="mt-5 max-w-[470px] text-[15px] leading-[1.8] text-[var(--ink-muted)] sm:text-[16px]">
            Manage events, posters, and RSVP forms for{" "}
            <span className="font-[system-ui,sans-serif]">µ</span>Learn CHN at College of
            Engineering Chengannur — all in one place, synced with the public
            chapter site.
          </p>
        </section>

        {/* Features list (bottom on mobile, bottom-left on desktop) */}
        <section className="portal-rise order-3 min-w-0 max-w-[560px] space-y-3 lg:col-start-1 lg:row-start-2 lg:self-start">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="group flex items-start gap-3.5 rounded-2xl border border-[var(--line)] bg-[var(--bg-elev)] p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--line-strong)] hover:shadow-[var(--shadow)]"
              >
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-[var(--ink)]">
                    {feature.title}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--ink-muted)]">
                    {feature.copy}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        {/* Sign-in card (middle on mobile, right on desktop) */}
        <section className="portal-rise portal-rise-delay-2 order-2 w-full min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center lg:justify-self-end">
          <div className="relative mx-auto w-full max-w-[460px] overflow-hidden rounded-[2rem] border border-[var(--line)] bg-[var(--bg-elev)] p-6 shadow-[var(--shadow-lg)] sm:p-8">
            <div
              className="absolute -top-px left-10 right-10 h-px bg-gradient-to-r from-transparent via-[var(--brand)] to-transparent opacity-80"
              aria-hidden="true"
            />
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--ink-muted)]">
                  Welcome back
                </p>
                <h2 className="mt-2 font-display text-[26px] font-semibold tracking-[-0.02em] text-[var(--ink)]">
                  Team sign in
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(46,133,254,0.2)] bg-[var(--brand-soft)] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--brand)]">
                <ShieldCheck className="h-3 w-3" />
                Secure
              </span>
            </div>

            <p className="mt-3 text-[13px] leading-relaxed text-[var(--ink-muted)]">
              Access is limited to Admin and Documentation team members.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {notice && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-amber-800">
                  {notice}
                </p>
              )}

              <div>
                <label
                  htmlFor="portal-email"
                  className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink-muted)]"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                  <input
                    id="portal-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="lead@mulearnchn.org"
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] py-3 pl-10 pr-3.5 text-sm text-[var(--ink)] outline-none transition-all placeholder:text-[var(--ink-muted)]/70 focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="portal-password"
                  className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink-muted)]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                  <input
                    id="portal-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] py-3 pl-10 pr-11 text-sm text-[var(--ink)] outline-none transition-all placeholder:text-[var(--ink-muted)]/70 focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--ink-muted)] transition-colors hover:text-[var(--brand)]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(46,133,254,0.24)] transition-all duration-300 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-[0_14px_30px_rgba(46,133,254,0.32)] disabled:translate-y-0 disabled:opacity-60"
              >
                <span>{loading ? "Signing in..." : "Sign in to portal"}</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </button>
            </form>

            <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] px-3.5 py-3">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand)]" />
              <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
                Need access? Ask a chapter admin to add your email to the portal
                team, then sign in with the password set in Supabase Auth.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
