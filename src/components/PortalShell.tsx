"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  CalendarDays,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  X,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { PortalMember } from "@/lib/types";
import { MulearnLogo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

export function PortalShell({
  member,
  children,
}: {
  member: PortalMember;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [indicator, setIndicator] = useState({ left: 0, width: 0, opacity: 0 });
  const navRef = useRef<HTMLDivElement>(null);

  const links = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/dashboard/events", label: "Events", icon: CalendarDays },
    { href: "/dashboard/forms", label: "RSVP Forms", icon: FileSpreadsheet },
    ...(member.role === "admin"
      ? [{ href: "/dashboard/team", label: "Team", icon: Users }]
      : []),
  ];

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname.startsWith(href);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onResize = () => {
      if (window.innerWidth >= 1024) setOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const moveIndicator = (el: HTMLElement | null) => {
    const container = navRef.current;
    if (!el || !container) {
      setIndicator((prev) => ({ ...prev, opacity: 0 }));
      return;
    }
    const c = container.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setIndicator({ left: r.left - c.left, width: r.width, opacity: 1 });
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  const initials = member.full_name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="portal-atmosphere min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <header className="fixed inset-x-0 top-0 z-50 px-3 sm:px-6">
        <div
          className={`mx-auto transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            scrolled ? "mt-3 max-w-[900px]" : "mt-4 max-w-[1280px] sm:mt-5"
          }`}
        >
          <div
            className={`relative flex items-center justify-between gap-3 transition-[background-color,border-radius,box-shadow,padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              scrolled
                ? "rounded-full bg-[var(--nav-bg)] px-4 py-2 shadow-[var(--shadow)] backdrop-blur-xl"
                : "rounded-2xl border border-[var(--line)] bg-[var(--nav-bg)] px-3 py-2.5 shadow-[var(--shadow)] backdrop-blur-xl sm:px-4"
            }`}
          >
            {/* Brand */}
            <Link
              href="/dashboard"
              aria-label="µLearn CHN Portal home"
              className="group relative z-10 flex shrink-0 items-center gap-2.5"
            >
              <MulearnLogo
                animated
                delay={0.15}
                variant="color"
                className={`w-auto transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:brightness-110 ${
                  scrolled ? "h-[22px]" : "h-7 sm:h-8"
                }`}
              />
              <span
                className={`hidden items-center gap-2.5 overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:flex ${
                  scrolled
                    ? "max-w-0 opacity-0 -translate-x-2"
                    : "max-w-[140px] opacity-100 translate-x-0"
                }`}
              >
                <span className="h-6 w-px bg-[var(--line)]" aria-hidden="true" />
                <span className="flex flex-col leading-none whitespace-nowrap">
                  <span className="font-display text-[11px] font-semibold tracking-[0.28em] text-[var(--ink)]">
                    CHN
                  </span>
                  <span className="mt-1 text-[9px] uppercase tracking-[0.2em] text-[var(--ink-muted)]">
                    Portal
                  </span>
                </span>
              </span>
            </Link>

            {/* Desktop nav */}
            <nav
              className="hidden items-center justify-center lg:flex"
              aria-label="Portal navigation"
            >
              <div
                ref={navRef}
                onMouseLeave={() =>
                  setIndicator((prev) => ({ ...prev, opacity: 0 }))
                }
                className={`relative flex items-center gap-1 rounded-full transition-[border-color,background-color,padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  scrolled
                    ? "border border-transparent bg-transparent px-1 py-1"
                    : "border border-[var(--line)] bg-[var(--bg-elev)]/70 px-2 py-1.5"
                }`}
              >
                <span
                  className="pointer-events-none absolute bottom-1 top-1 rounded-full border border-[rgba(46,133,254,0.18)] bg-[var(--brand-soft)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    left: indicator.left,
                    width: indicator.width,
                    opacity: indicator.opacity,
                  }}
                  aria-hidden="true"
                />
                {links.map((link) => {
                  const active = isActive(link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onMouseEnter={(e) => moveIndicator(e.currentTarget)}
                      onFocus={(e) => moveIndicator(e.currentTarget)}
                      aria-current={active ? "page" : undefined}
                      className={`relative z-10 rounded-full font-medium transition-all duration-300 ${
                        scrolled
                          ? "px-3 py-1.5 text-[12px]"
                          : "px-3.5 py-2 text-[13px]"
                      } ${
                        active
                          ? "text-[var(--brand)]"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </div>
            </nav>

            {/* Desktop actions */}
            <div className="hidden items-center gap-2 lg:flex">
              <ThemeToggle />
              <div className="hidden items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--bg-elev)]/70 py-1 pl-1 pr-3 xl:flex">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand)] text-[11px] font-semibold text-white">
                  {initials || "µ"}
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="max-w-[130px] truncate text-[12px] font-semibold text-[var(--ink)]">
                    {member.full_name}
                  </span>
                  <span className="text-[9px] font-medium uppercase tracking-[0.18em] text-[var(--brand)]">
                    {member.role}
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[var(--line)] bg-[var(--bg-elev)] px-3.5 text-[12px] font-semibold text-[var(--ink-muted)] transition-all duration-300 hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-60"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">
                  {signingOut ? "Signing out..." : "Sign out"}
                </span>
              </button>
            </div>

            {/* Mobile actions */}
            <div className="flex items-center gap-2 lg:hidden">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-label={open ? "Close menu" : "Open menu"}
                aria-expanded={open}
                aria-controls="portal-mobile-nav"
                className="relative z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--bg-elev)] text-[var(--ink)] transition-all duration-300 hover:border-[var(--line-strong)] hover:text-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
              >
                {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile overlay */}
      <AnimatePresence>
        {open && (
          <motion.div
            id="portal-mobile-nav"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-40 lg:hidden"
          >
            <div
              className="absolute inset-0 bg-[var(--bg)]/95 backdrop-blur-xl"
              onClick={() => setOpen(false)}
            />
            <div className="relative flex h-full flex-col justify-between overflow-y-auto px-6 pb-10 pt-28 sm:px-8">
              <div>
                <p className="mb-8 flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.28em] text-[var(--ink-muted)]">
                  <span className="h-px w-8 bg-[var(--brand)]" aria-hidden="true" />
                  Portal navigation
                </p>
                <nav className="flex flex-col" aria-label="Mobile portal navigation">
                  {links.map((link, i) => {
                    const active = isActive(link.href);
                    const Icon = link.icon;
                    return (
                      <motion.div
                        key={link.href}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        transition={{
                          duration: 0.35,
                          delay: 0.03 + i * 0.04,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                      >
                        <Link
                          href={link.href}
                          onClick={() => setOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className="group flex items-center justify-between border-b border-[var(--line)] py-4"
                        >
                          <span className="flex items-baseline gap-4">
                            <span className="font-display text-[11px] tracking-[0.18em] text-[var(--ink-muted)]">
                              0{i + 1}
                            </span>
                            <span
                              className={`font-display text-[26px] tracking-[-0.02em] transition-colors duration-300 sm:text-[32px] ${
                                active
                                  ? "text-[var(--brand)]"
                                  : "text-[var(--ink)] group-hover:text-[var(--brand)]"
                              }`}
                            >
                              {link.label}
                            </span>
                          </span>
                          <Icon
                            className={`h-5 w-5 transition-all duration-300 ${
                              active
                                ? "text-[var(--brand)]"
                                : "text-[var(--ink-muted)] group-hover:text-[var(--brand)]"
                            }`}
                          />
                        </Link>
                      </motion.div>
                    );
                  })}
                </nav>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, delay: 0.24 }}
                className="mt-10 space-y-6"
              >
                <div className="flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg-elev)] p-4">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand)] text-sm font-semibold text-white">
                    {initials || "µ"}
                  </span>
                  <span className="flex min-w-0 flex-col leading-tight">
                    <span className="truncate text-sm font-semibold text-[var(--ink)]">
                      {member.full_name}
                    </span>
                    <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--brand)]">
                      {member.role} access
                    </span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="group inline-flex w-full items-center justify-between rounded-full border border-[var(--line)] bg-[var(--bg-elev)] px-6 py-4 text-[15px] font-semibold text-[var(--ink)] transition-all duration-300 hover:border-red-300 hover:text-red-600 disabled:opacity-60"
                >
                  <span>{signingOut ? "Signing out..." : "Sign out"}</span>
                  <LogOut className="h-5 w-5" />
                </button>

                <div className="flex items-center justify-between text-[12px] tracking-[0.06em] text-[var(--ink-muted)]">
                  <span>µLearn CHN Portal</span>
                  <span className="text-[var(--brand)]">CHN</span>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-16 pt-28 sm:px-6 sm:pt-32 lg:px-8">
        {children}
      </main>

      <footer className="mx-auto w-full max-w-[1280px] px-4 pb-8 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-3 border-t border-[var(--line)] pt-5 text-[11px] text-[var(--ink-muted)] sm:flex-row sm:items-center">
          <p>
            µLearn CHN &middot; College of Engineering Chengannur
          </p>
          <a
            href="https://mulearn.org"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-[var(--brand)] transition-colors hover:text-[var(--brand-ink)]"
          >
            mulearn.org
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </footer>
    </div>
  );
}
