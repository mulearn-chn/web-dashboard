"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  Plus,
  Users,
  X,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { PortalMember } from "@/lib/types";
import { MulearnLogo, MuSymbol } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

const SIDEBAR_STORAGE_KEY = "portal-sidebar-collapsed";

function NavigationIcon({ icon: Icon }: { icon: typeof CalendarDays }) {
  const { pending } = useLinkStatus();
  return pending ? (
    <LoaderCircle role="status" aria-label="Loading page" className="h-[18px] w-[18px] shrink-0 animate-spin" />
  ) : (
    <Icon className="h-[18px] w-[18px] shrink-0 stroke-[2]" />
  );
}

export function PortalShell({
  member,
  children,
}: {
  member: PortalMember;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 28,
    mass: 0.25,
  });

  const links = [
    ...(member.role === "event_admin" ? [] : [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }]),
    { href: "/dashboard/events", label: "Events", icon: CalendarDays },
    { href: "/dashboard/forms", label: "Forms", icon: FileSpreadsheet },
    ...(member.role === "admin"
      ? [{ href: "/dashboard/team", label: "Team", icon: Users }]
      : []),
  ];

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname.startsWith(href);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "true") setCollapsed(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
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

  const renderSidebarContent = (isRail: boolean, isMobileDrawer = false) => (
    <div className="relative flex h-full flex-col overflow-hidden rounded-[26px] border-2 border-[var(--line-strong)] bg-[var(--nav-bg)] text-[var(--ink)] shadow-[var(--shadow)] backdrop-blur-xl">
      {/* Brand header */}
      <div
        className={`flex items-center px-4 pb-3 pt-4 ${
          isRail ? "justify-center" : "justify-between"
        }`}
      >
        <Link
          href="/dashboard"
          aria-label="µLearn CHN Portal home"
          className="group flex min-w-0 items-center gap-2"
        >
          {isRail ? (
            <MuSymbol
              variant="color"
              className="h-7 w-auto shrink-0 transition-transform duration-300 group-hover:scale-[1.05]"
            />
          ) : (
            <MulearnLogo
              variant="color"
              className="h-6 w-auto shrink-0 transition-transform duration-300 group-hover:scale-[1.03]"
            />
          )}
          {!isRail && (
            <span className="flex items-center gap-2 overflow-hidden">
              <span className="border-l-2 border-[var(--line)] pl-2 font-word text-[12px] tracking-wide text-[var(--ink)]">
                CHN
              </span>
              <span className="rounded-full border border-[var(--line-strong)] bg-[var(--sun)] px-2 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wider text-[#0B2463]">
                Portal
              </span>
            </span>
          )}
        </Link>

        {isMobileDrawer ? (
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-[var(--line-strong)] bg-[var(--bg-elev)] text-[var(--ink)] transition hover:bg-[var(--sun)] hover:text-[#0B2463]"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {/* Lido lane rope divider */}
      <div className="px-3 pb-2">
        <div className="lido-rope" aria-hidden="true" />
      </div>

      {/* Desktop collapse / expand edge button */}
      {!isMobileDrawer && (
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={isRail ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
          title={isRail ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
          className="absolute -right-0.5 top-[78px] z-20 grid h-8 w-5 place-items-center rounded-l-lg border-2 border-r-0 border-[var(--line-strong)] bg-[var(--sun)] text-[#0B2463] transition hover:w-6"
        >
          {isRail ? (
            <ChevronRight className="h-3.5 w-3.5 stroke-[2.5]" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5 stroke-[2.5]" />
          )}
        </button>
      )}

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-3">
        {!isRail && (
          <p className="mb-2.5 flex items-center gap-2 px-2 font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--ink-muted)]">
            <span className="h-2 w-2 rounded-full bg-[var(--coral)]" aria-hidden="true" />
            Workspace
          </p>
        )}

        <nav aria-label="Portal navigation" className="space-y-1.5">
          {links.map((link) => {
            const active = isActive(link.href);
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                onNavigate={() => setOpen(false)}
                title={isRail ? link.label : undefined}
                aria-current={active ? "page" : undefined}
                className={`group relative flex h-11 items-center rounded-xl border-2 transition-all duration-150 ${
                  isRail ? "justify-center px-0" : "gap-3 px-3"
                } ${
                  active
                    ? "border-[var(--line-strong)] bg-[var(--sun)] text-[#0B2463] shadow-[3px_3px_0_var(--line-strong)]"
                    : "border-transparent text-[var(--ink-muted)] hover:border-[var(--line)] hover:bg-[var(--bg-soft)] hover:text-[var(--ink)]"
                }`}
              >
                <NavigationIcon icon={Icon} />
                {!isRail && (
                  <span className="truncate text-[13px] font-semibold">
                    {link.label}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Quick Create CTA */}
        {member.role !== "event_admin" && <div className="mt-5">
          {isRail ? (
            <Link
              href="/dashboard/events?new=1"
              title="Create new event"
              aria-label="Create new event"
              className="mx-auto grid h-11 w-11 place-items-center rounded-xl border-2 border-[var(--line-strong)] bg-[var(--pool)] text-white shadow-[3px_3px_0_var(--line-strong)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0 active:translate-y-0"
            >
              <Plus className="h-5 w-5 stroke-[2.5]" />
            </Link>
          ) : (
            <Link
              href="/dashboard/events?new=1"
              className="group flex items-center justify-between rounded-2xl border-2 border-[var(--line-strong)] bg-[var(--pool)] p-3 text-white shadow-[4px_4px_0_var(--line-strong)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0 active:translate-y-0"
            >
              <div className="min-w-0">
                <p className="text-[13px] font-bold leading-tight">
                  New event
                </p>
                <p className="mt-0.5 truncate font-mono text-[10px] text-white/85">
                  Publish &amp; attach RSVP
                </p>
              </div>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border-2 border-[#0B2463] bg-[var(--mint)] text-[#0B2463] transition-transform group-hover:rotate-90">
                <Plus className="h-4 w-4 stroke-[2.5]" />
              </span>
            </Link>
          )}
        </div>}
      </div>

      {/* Bottom Account & Controls Dock */}
      <div className="border-t-2 border-[var(--line)] p-3">
        {!isRail && (
          <div className="mb-2.5 flex items-center gap-2.5 rounded-2xl border-2 border-[var(--line-strong)] bg-[var(--bg-elev)] p-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-[#0B2463] bg-[var(--coral)] font-mono text-[11px] font-medium text-white">
              {initials || "µ"}
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[12px] font-bold text-[var(--ink)]">
                {member.full_name}
              </p>
              <p className="mt-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--brand)]">
                {member.role}
              </p>
            </div>
          </div>
        )}

        <div
          className={`flex rounded-2xl border-2 border-[var(--line)] bg-[var(--bg-soft)] p-1.5 ${
            isRail
              ? "flex-col items-center gap-1.5"
              : "flex-row items-center justify-between gap-1.5"
          }`}
        >
          <ThemeToggle className="!h-9 !w-9 !rounded-xl !border-2 !border-[var(--line-strong)]" />

          <a
            href="https://mulearn.org"
            target="_blank"
            rel="noopener noreferrer"
            title="mulearn.org"
            aria-label="Visit mulearn.org"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--line-strong)] bg-[var(--bg-elev)] text-[var(--ink)] transition hover:bg-[var(--mint)] hover:text-[#0B2463]"
          >
            <ArrowUpRight className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            title={signingOut ? "Signing out..." : "Sign out"}
            aria-label="Sign out"
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border-2 border-[var(--line-strong)] bg-[var(--bg-elev)] text-[12px] font-semibold text-[var(--ink)] transition hover:bg-[var(--coral)] hover:text-white disabled:opacity-50 ${
              isRail ? "w-9 px-0" : "flex-1 px-2.5"
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!isRail && <span>{signingOut ? "..." : "Sign out"}</span>}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="portal-atmosphere min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      {/* Top scroll progress bar */}
      <motion.div
        style={{ scaleX: progress }}
        className="fixed inset-x-0 top-0 z-[70] h-[3px] origin-left bg-[var(--brand)]"
        aria-hidden="true"
      />
      {/* Desktop Lido sidebar */}
      <aside
        className={`fixed bottom-4 left-4 top-4 z-40 hidden transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block ${
          collapsed ? "w-[74px]" : "w-[260px]"
        }`}
      >
        {renderSidebarContent(collapsed, false)}
      </aside>

      {/* Mobile top bar (matches mulearn-chn-next pill navbar) */}
      <header className="site-nav pointer-events-none fixed inset-x-0 top-0 z-30 lg:hidden">
        <div className="pointer-events-auto mx-auto flex items-center justify-between gap-2 rounded-full border-2 border-[var(--line-strong)] bg-[var(--bg-elev)] py-1.5 pl-2 pr-2 shadow-[3px_4px_0_var(--line-strong)]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="portal-mobile-drawer"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--line-strong)] bg-[var(--sun)] text-[#0B2463] transition active:scale-95"
            >
              <Menu className="h-5 w-5 stroke-[2.2]" />
            </button>

            <Link href="/dashboard" className="flex items-center gap-2 pl-1">
              <MulearnLogo variant="color" className="h-5 w-auto" />
              <span className="border-l-2 border-[var(--line)] pl-2 font-word text-[11px] tracking-wide text-[var(--ink)]">
                CHN
              </span>
            </Link>
          </div>

          <ThemeToggle className="!h-10 !w-10 !border-2 !border-[var(--line-strong)]" />
        </div>
      </header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {open && (
          <div id="portal-mobile-drawer" className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-[#0B2463]/45 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 h-full w-[280px] max-w-[85vw] p-3"
            >
              {renderSidebarContent(false, true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main dashboard content */}
      <main
        className={`mx-auto min-w-0 w-full max-w-[1440px] px-4 pb-16 pt-24 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-6 lg:pt-8 ${
          collapsed ? "lg:pl-[114px] lg:pr-8" : "lg:pl-[300px] lg:pr-8"
        }`}
      >
        {children}
      </main>

      <footer
        className={`mx-auto min-w-0 w-full max-w-[1440px] px-4 pb-8 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-6 ${
          collapsed ? "lg:pl-[114px] lg:pr-8" : "lg:pl-[300px] lg:pr-8"
        }`}
      >
        <div className="flex flex-col items-start justify-between gap-3 border-t-2 border-[var(--line)] pt-5 font-mono text-[11px] text-[var(--ink-muted)] sm:flex-row sm:items-center">
          <p>µLearn CHN &middot; College of Engineering Chengannur</p>
          <a
            href="https://mulearn.org"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--brand)] transition-colors hover:underline"
          >
            mulearn.org
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </footer>
    </div>
  );
}
