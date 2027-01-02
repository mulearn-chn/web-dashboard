"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  DollarSign,
  FileText,
  Instagram,
  Link2,
  Loader2,
  Lock,
  Paperclip,
  Percent,
  ScanBarcode,
  ShieldCheck,
  Star,
  Upload,
  User,
  X,
} from "lucide-react";
import {
  motion,
  useScroll,
  useSpring,
  type Variants,
} from "framer-motion";
import { MulearnLogo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { FormField, UploadedFile } from "@/lib/types";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_FILES = 5;

function formatBytes(bytes: number): string {
  if (!bytes) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055, delayChildren: 0.08 } },
};

const item: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
  },
};

export function PublicRsvpForm({
  slug,
  title,
  description,
  bannerUrl,
  organizedBy = "µLearn CHN",
  organizerLogoUrl,
  accentColor,
  fields,
  isOpen,
  isFull,
  eventTitle,
  eventDate,
}: {
  slug: string;
  title: string;
  description: string;
  bannerUrl: string | null;
  organizedBy?: string;
  organizerLogoUrl?: string | null;
  accentColor?: string | null;
  fields: FormField[];
  isOpen: boolean;
  isFull: boolean;
  eventTitle?: string | null;
  eventDate?: string | null;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [files, setFiles] = useState<Record<string, UploadedFile[]>>({});
  const [uploads, setUploads] = useState<Record<string, number>>({});
  const [dragging, setDragging] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const sending = useRef(false);
  const submissionId = useRef<string | null>(null);
  const [retry, setRetry] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedName, setSubmittedName] = useState("");
  const [pageIndex, setPageIndex] = useState(0);

  const pages = useMemo(() => {
    const groups = new Map<number, FormField[]>();
    for (const f of fields) {
      const p = f.page && f.page > 0 ? f.page : 1;
      if (!groups.has(p)) groups.set(p, []);
      groups.get(p)!.push(f);
    }
    return Array.from(groups.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, list]) => list);
  }, [fields]);

  const isMultiPage = pages.length > 1;
  const currentFields = pages[pageIndex] ?? fields;

  const mainSiteUrl =
    process.env.NEXT_PUBLIC_MAIN_SITE_URL || "https://mulearn-chn-v2.vercel.app";

  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 28,
    mass: 0.25,
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const uploadingTotal = Object.values(uploads).reduce((sum, n) => sum + n, 0);
  const open = isOpen && !isFull;

  const textValue = (id: string) => {
    const value = answers[id];
    return typeof value === "string" ? value : "";
  };

  const listValue = (id: string) => {
    const value = answers[id];
    return Array.isArray(value) ? value : [];
  };

  const setText = (id: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [id]: value }));
    setErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const toggleOption = (id: string, option: string) => {
    setAnswers((prev) => {
      const current = Array.isArray(prev[id]) ? (prev[id] as string[]) : [];
      const next = current.includes(option)
        ? current.filter((value) => value !== option)
        : [...current, option];
      return { ...prev, [id]: next };
    });
    setErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const uploadFiles = async (field: FormField, incoming: FileList | File[]) => {
    const list = Array.from(incoming);
    if (list.length === 0) return;

    const existing = files[field.id] ?? [];
    const limit = field.multiple ? MAX_FILES : 1;
    const remaining = Math.max(0, limit - existing.length);

    if (remaining === 0) {
      setErrors((prev) => ({
        ...prev,
        [field.id]: field.multiple
          ? `You can attach up to ${MAX_FILES} files.`
          : "Only one file is allowed here. Remove the current file first.",
      }));
      return;
    }

    const toUpload = list.slice(0, remaining);
    setUploads((prev) => ({
      ...prev,
      [field.id]: (prev[field.id] ?? 0) + toUpload.length,
    }));

    for (const file of toUpload) {
      try {
        const payload = new FormData();
        payload.append("slug", slug);
        payload.append("fieldId", field.id);
        payload.append("file", file);

        const res = await fetch("/api/public/upload", {
          method: "POST",
          body: payload,
          signal: AbortSignal.timeout(60000),
        });
        const data = (await res.json()) as {
          file?: UploadedFile;
          error?: string;
        };
        if (!res.ok || !data.file) {
          setErrors(prev => ({ ...prev, [field.id]: data.error || "Choose the file again to retry." }));
          continue;
        }

        setFiles((prev) => ({
          ...prev,
          [field.id]: [...(prev[field.id] ?? []), data.file!],
        }));
        setErrors((prev) => {
          if (!prev[field.id]) return prev;
          const next = { ...prev };
          delete next[field.id];
          return next;
        });
      } catch {
        setErrors((prev) => ({
          ...prev,
          [field.id]:
            "Upload interrupted. Check your connection and choose the file again.",
        }));
      } finally {
        setUploads((prev) => {
          const next = { ...prev };
          const count = (next[field.id] ?? 1) - 1;
          if (count <= 0) delete next[field.id];
          else next[field.id] = count;
          return next;
        });
      }
    }
  };

  const removeFile = (fieldId: string, url: string) => {
    setFiles((prev) => ({
      ...prev,
      [fieldId]: (prev[fieldId] ?? []).filter((file) => file.url !== url),
    }));
  };

  const validate = (targetFields: FormField[] = fields) => {
    const next: Record<string, string> = {};

    for (const field of targetFields) {
      if (field.type === "file") {
        if (field.required && (files[field.id]?.length ?? 0) === 0) {
          next[field.id] = "Please attach the requested file.";
        }
        continue;
      }

      if (
        (field.type === "checkbox" || field.type === "multiselect") &&
        (field.options?.length ?? 0) > 0
      ) {
        if (field.required && listValue(field.id).length === 0) {
          next[field.id] = "Choose at least one option.";
        }
        continue;
      }

      if (field.type === "checkbox") {
        if (field.required && textValue(field.id) !== "Yes") {
          next[field.id] = "Please tick this box.";
        }
        continue;
      }

      const value = textValue(field.id).trim();
      if (field.required && !value) {
        next[field.id] = "This question is required.";
      } else if (value && field.type === "email" && !EMAIL_REGEX.test(value)) {
        next[field.id] = "Enter a valid email address.";
      } else if (value && field.type === "url") {
        try {
          const parsed = new URL(value);
          if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
        } catch {
          next[field.id] = "Enter a valid link (https://…).";
        }
      }
    }

    setErrors(next);
    const firstId = Object.keys(next)[0];
    if (firstId) {
      document
        .getElementById(`field-${firstId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    }
    return true;
  };

  const handleNextPage = () => {
    setFormError(null);
    if (!validate(currentFields)) return;
    setPageIndex((i) => Math.min(pages.length - 1, i + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending.current || submitted) return;
    setFormError(null);

    if (!open) return;

    if (uploadingTotal > 0) {
      setFormError("Please wait for the uploads to finish before submitting.");
      return;
    }

    if (!validate()) return;

    sending.current = true;
    setRetry(false);
    setSubmitting(true);
    try {
      const payloadAnswers: Record<string, unknown> = {};

      for (const field of fields) {
        if (field.type === "file") {
          const list = files[field.id] ?? [];
          if (list.length > 0) {
            payloadAnswers[field.id] =
              field.multiple || list.length > 1 ? list : list[0];
          }
        } else if (
          (field.type === "checkbox" || field.type === "multiselect") &&
          (field.options?.length ?? 0) > 0
        ) {
          const list = listValue(field.id);
          if (list.length > 0) payloadAnswers[field.id] = list;
        } else {
          const value = textValue(field.id).trim();
          if (value) payloadAnswers[field.id] = value;
        }
      }

      const nameField = fields.find(
        (field) => /name/i.test(field.label) && field.type === "text"
      );
      const name = nameField ? textValue(nameField.id).trim() : "";

      // Reuse this ID until a definitive rejection. A lost success response
      // must not create another record, including on a standalone survey.
      submissionId.current ??= crypto.randomUUID();
      const res = await fetch(`/api/public/forms/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: payloadAnswers, submissionId: submissionId.current }),
        signal: AbortSignal.timeout(20000),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        if (res.status >= 400 && res.status < 500 && res.status !== 429) submissionId.current = null;
        setRetry(res.status === 429 || res.status >= 500);
        setFormError(data.error || "We could not confirm your response. Please try again.");
        return;
      }

      setSubmittedName(name);
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setRetry(true);
      setFormError("We couldn't confirm your response. Your answers are still here. Check your connection and try again.");
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  };

  const questionCount = fields.length;

  const eventBadge = useMemo(() => {
    if (eventTitle) return eventTitle;
    return "Data Collection";
  }, [eventTitle]);

  return (
    <div
      className="portal-atmosphere relative min-h-screen bg-[var(--bg)] text-[var(--ink)]"
      style={
        accentColor
          ? ({ "--brand": accentColor } as React.CSSProperties)
          : undefined
      }
    >
      <motion.div
        style={{ scaleX: progress }}
        className="fixed inset-x-0 top-0 z-[70] h-[3px] origin-left bg-[var(--brand)]"
        aria-hidden="true"
      />

      {/* Navbar */}
      <header className="fixed inset-x-0 top-0 z-50 px-3 sm:px-6">
        <div
          className={`mx-auto transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            scrolled ? "mt-3 max-w-[980px]" : "mt-4 max-w-[1180px] sm:mt-5"
          }`}
        >
          <div
            className={`relative flex items-center justify-between gap-3 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              scrolled
                ? "rounded-full bg-[var(--nav-bg)] px-4 py-2 shadow-[var(--shadow)] backdrop-blur-xl"
                : "rounded-2xl border border-[var(--line)] bg-[var(--nav-bg)] px-3 py-2.5 shadow-[var(--shadow)] backdrop-blur-xl sm:px-4"
            }`}
          >
            <a
              href={mainSiteUrl}
              aria-label="µLearn CHN"
              className="flex shrink-0 items-center gap-2.5"
            >
              <MulearnLogo
                animated
                delay={0.1}
                variant="color"
                className={`w-auto transition-all duration-500 ${
                  scrolled ? "h-[22px]" : "h-7 sm:h-8"
                }`}
              />
              <span
                className={`hidden items-center gap-2.5 overflow-hidden transition-all duration-500 sm:flex ${
                  scrolled
                    ? "max-w-0 opacity-0 -translate-x-2"
                    : "max-w-[150px] opacity-100 translate-x-0"
                }`}
              >
                <span className="h-6 w-px bg-[var(--line)]" aria-hidden="true" />
                <span className="flex flex-col leading-none whitespace-nowrap">
                  <span className="font-display text-[11px] font-semibold tracking-[0.28em] text-[var(--ink)]">
                    CHN
                  </span>
                  <span className="mt-1 text-[9px] uppercase tracking-[0.2em] text-[var(--ink-muted)]">
                    RSVP
                  </span>
                </span>
              </span>
            </a>

            <div className="flex items-center gap-2">
              <a
                href={mainSiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--bg-elev)] px-3.5 py-2 text-[11px] font-semibold text-[var(--ink-muted)] transition-all hover:border-[var(--line-strong)] hover:text-[var(--brand)] sm:inline-flex"
              >
                Main site
                <ArrowUpRight className="h-3 w-3" />
              </a>
              <ThemeToggle />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1180px] px-4 pb-20 pt-28 sm:px-6 sm:pt-32">
        <div className="grid gap-8 lg:grid-cols-[0.44fr_0.56fr] lg:items-start lg:gap-10">
          {/* Summary */}
          <motion.aside
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="lg:sticky lg:top-28"
          >
            <div className="overflow-hidden rounded-[2rem] border border-[var(--line)] bg-[var(--bg-elev)] shadow-[var(--shadow)]">
              <div className="relative">
                {bannerUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={bannerUrl}
                    alt={title}
                    className="h-[230px] w-full object-cover sm:h-[290px]"
                  />
                ) : (
                  <div className="relative flex h-[230px] w-full items-center justify-center overflow-hidden bg-[var(--brand-soft)] sm:h-[290px]">
                    <div
                      className="absolute inset-0 opacity-[0.55]"
                      style={{
                        backgroundImage:
                          "radial-gradient(circle at 20% 20%, rgba(46,133,254,0.35), transparent 45%), radial-gradient(circle at 80% 70%, rgba(46,133,254,0.2), transparent 50%)",
                      }}
                      aria-hidden="true"
                    />
                    <span className="relative font-display text-3xl font-semibold tracking-[-0.03em] text-[var(--brand)]">
                      µLearn CHN
                    </span>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/45 to-transparent" />
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {open ? "Accepting responses" : "Closed"}
                </span>
              </div>

              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-[var(--brand-soft)] px-3 py-1 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[var(--brand)]">
                    {eventBadge}
                  </span>
                  {eventDate && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                      <CalendarDays className="h-3 w-3" />
                      {eventDate}
                    </span>
                  )}
                </div>

                <h1 className="mt-4 font-display text-[clamp(28px,3.6vw,40px)] font-semibold leading-[1.05] tracking-[-0.035em] text-[var(--ink)]">
                  {title}
                </h1>

                {description && (
                  <p className="mt-3 text-[13.5px] leading-[1.8] text-[var(--ink-muted)]">
                    {description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2">
                  <div className="flex items-center gap-2">
                    <MulearnLogo variant="color" className="h-4 w-auto shrink-0" />
                    {organizerLogoUrl && (
                      <>
                        <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                          ×
                        </span>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={organizerLogoUrl}
                          alt={organizedBy}
                          className="h-6 w-6 rounded-md object-contain"
                        />
                      </>
                    )}
                  </div>
                  <div className="min-w-0 border-l border-[var(--line)] pl-2.5">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                      Organized by
                    </p>
                    <p className="truncate text-[11.5px] font-semibold text-[var(--ink)]">
                      {organizedBy || "µLearn CHN"}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className={`rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 ${isMultiPage ? "" : "sm:col-span-2"}`}>
                    <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                      Questions
                    </p>
                    <p className="mt-1 font-display text-lg leading-none text-[var(--ink)]">
                      {String(questionCount).padStart(2, "0")}
                    </p>
                  </div>
                  {isMultiPage && (
                    <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5">
                      <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                        Pages
                      </p>
                      <p className="mt-1 font-display text-lg leading-none text-[var(--ink)]">
                        {String(pages.length).padStart(2, "0")}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--line)] bg-[var(--bg-elev)]/70 px-4 py-3.5 backdrop-blur">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" />
              <p className="text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
                Your answers go directly to the µLearn CHN team and are only used
                to review this response.
              </p>
            </div>
          </motion.aside>

          {/* Form */}
          <motion.section
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.6,
              delay: 0.08,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="relative overflow-hidden rounded-[2rem] border border-[var(--line)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-7"
          >
            <div
              className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(46,133,254,0.14),transparent_68%)] blur-2xl"
              aria-hidden="true"
            />

            {!open ? (
              <div className="relative flex min-h-[380px] flex-col items-center justify-center px-4 text-center">
                <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
                  <Lock className="h-6 w-6" />
                </span>
                <h2 className="mt-5 font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
                  {isFull ? "This form is full" : "Registrations are closed"}
                </h2>
                <p className="mt-2 max-w-[320px] text-[13px] leading-relaxed text-[var(--ink-muted)]">
                  {isFull
                    ? "We’ve reached the maximum number of responses for this form. Reach out to the µLearn CHN team if you need help."
                    : "This form is not accepting responses right now. Check back later or follow µLearn CHN for updates."}
                </p>
                <a
                  href="https://www.instagram.com/mulearn.chn"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-4 py-2.5 text-[12px] font-semibold text-[var(--brand)] transition-colors hover:bg-[var(--brand-soft)]"
                >
                  Follow updates
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            ) : submitted ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex min-h-[440px] flex-col items-center justify-center px-4 text-center"
              >
                <span className="relative inline-flex">
                  <span className="absolute inset-0 animate-ping rounded-full bg-[var(--brand-soft)]" />
                  <span className="relative inline-flex h-16 w-16 items-center justify-center rounded-full bg-[var(--brand)] text-white shadow-[0_16px_36px_rgba(46,133,254,0.35)]">
                    <CheckCircle2 className="h-8 w-8" />
                  </span>
                </span>
                <h2 className="mt-6 font-display text-[28px] font-semibold tracking-[-0.03em] text-[var(--ink)]">
                  Response recorded
                </h2>
                <p className="mt-2 max-w-[330px] text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
                  {submittedName
                    ? `Thanks, ${submittedName}. `
                    : "Thank you. "}
                  Your answers are now with the µLearn CHN team
                  {eventTitle ? ` for ${eventTitle}` : ""}.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                  <a
                    href={mainSiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 py-2.5 text-[12px] font-semibold text-white transition hover:brightness-110"
                  >
                    µLearn CHN
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href="https://www.instagram.com/mulearn.chn"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-4 py-2.5 text-[12px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
                  >
                    Instagram
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="relative">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-5">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--brand)]">
                      Registration form
                    </p>
                    <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
                      {questionCount === 0
                        ? "Confirm your registration below."
                        : "All fields marked * are required."}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-600">
                    <Lock className="h-3 w-3" />
                    Secure
                  </span>
                </div>

                {isMultiPage && (
                  <div className="mt-5">
                    <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-[var(--ink-muted)]">
                      <span>
                        Page {pageIndex + 1} of {pages.length}
                      </span>
                      <span>
                        {Math.round(((pageIndex + 1) / pages.length) * 100)}%
                      </span>
                    </div>
                    <div className="flex gap-1.5">
                      {pages.map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-1.5 flex-1 rounded-full transition-colors ${
                            idx <= pageIndex
                              ? "bg-[var(--brand)]"
                              : "bg-[var(--line)]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <motion.div
                  key={pageIndex}
                  variants={container}
                  initial="hidden"
                  animate="show"
                  className="mt-6 space-y-5"
                >
                  {currentFields.map((field) => {
                    const error = errors[field.id];
                    const fieldFiles = files[field.id] ?? [];
                    const isUploading = (uploads[field.id] ?? 0) > 0;
                    const hasOptions =
                      (field.type === "select" ||
                        field.type === "radio" ||
                        field.type === "checkbox" ||
                        field.type === "multiselect") &&
                      (field.options?.length ?? 0) > 0;

                    return (
                      <motion.div
                        key={field.id}
                        id={`field-${field.id}`}
                        variants={item}
                        className="scroll-mt-28"
                      >
                        <label
                          htmlFor={`input-${field.id}`}
                          className="block text-[13px] font-semibold leading-snug text-[var(--ink)]"
                        >
                          {field.label}
                          {field.required && (
                            <span className="ml-1 text-[var(--brand)]">*</span>
                          )}
                        </label>
                        {field.helpText && (
                          <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
                            {field.helpText}
                          </p>
                        )}

                        <div className="mt-2">
                          {field.type === "textarea" ? (
                            <textarea
                              id={`input-${field.id}`}
                              rows={4}
                              required={field.required}
                              value={textValue(field.id)}
                              onChange={(e) => setText(field.id, e.target.value)}
                              placeholder={field.placeholder}
                              aria-invalid={Boolean(error)}
                              className={`w-full resize-y rounded-xl border bg-[var(--bg)] px-3.5 py-3 text-[13.5px] text-[var(--ink)] outline-none transition-all placeholder:text-[var(--ink-muted)]/70 focus:border-[var(--brand)] focus:ring-4 focus:ring-[rgba(46,133,254,0.12)] ${
                                error
                                  ? "border-red-400"
                                  : "border-[var(--line)]"
                              }`}
                            />
                          ) : field.type === "select" ? (
                            <select
                              id={`input-${field.id}`}
                              required={field.required}
                              value={textValue(field.id)}
                              onChange={(e) => setText(field.id, e.target.value)}
                              aria-invalid={Boolean(error)}
                              className={`w-full rounded-xl border bg-[var(--bg)] px-3.5 py-3 text-[13.5px] text-[var(--ink)] outline-none transition-all focus:border-[var(--brand)] focus:ring-4 focus:ring-[rgba(46,133,254,0.12)] ${
                                error ? "border-red-400" : "border-[var(--line)]"
                              }`}
                            >
                              <option value="">Select an option</option>
                              {(field.options ?? []).map((option) => (
                                <option key={option} value={option}>
                                  {option}
                                </option>
                              ))}
                            </select>
                          ) : field.type === "radio" && hasOptions ? (
                            <div className="grid gap-2 sm:grid-cols-2">
                              {(field.options ?? []).map((option) => {
                                const checked = textValue(field.id) === option;
                                return (
                                  <label
                                    key={option}
                                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-3 text-[12.5px] transition-all duration-200 ${
                                      checked
                                        ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--ink)]"
                                        : "border-[var(--line)] bg-[var(--bg)] text-[var(--ink-muted)] hover:border-[var(--line-strong)]"
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name={field.id}
                                      value={option}
                                      checked={checked}
                                      onChange={() => setText(field.id, option)}
                                      className="h-4 w-4 accent-[var(--brand)]"
                                    />
                                    <span>{option}</span>
                                  </label>
                                );
                              })}
                            </div>
                          ) : (field.type === "checkbox" || field.type === "multiselect") && hasOptions ? (
                            <div className="grid gap-2 sm:grid-cols-2">
                              {(field.options ?? []).map((option) => {
                                const checked = listValue(field.id).includes(option);
                                return (
                                  <label
                                    key={option}
                                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-3 text-[12.5px] transition-all duration-200 ${
                                      checked
                                        ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--ink)]"
                                        : "border-[var(--line)] bg-[var(--bg)] text-[var(--ink-muted)] hover:border-[var(--line-strong)]"
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      value={option}
                                      checked={checked}
                                      onChange={() => toggleOption(field.id, option)}
                                      className="h-4 w-4 rounded accent-[var(--brand)]"
                                    />
                                    <span>{option}</span>
                                  </label>
                                );
                              })}
                            </div>
                          ) : field.type === "rating" ? (
                            <div className="flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5">
                              {[1, 2, 3, 4, 5].map((score) => {
                                const current = Number(textValue(field.id)) || 0;
                                const active = score <= current;
                                return (
                                  <button
                                    key={score}
                                    type="button"
                                    onClick={() => setText(field.id, String(score))}
                                    aria-label={`Rate ${score} out of 5`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg transition-transform hover:scale-110"
                                  >
                                    <Star
                                      className={`h-5 w-5 transition-colors ${
                                        active
                                          ? "fill-amber-400 text-amber-400"
                                          : "text-[var(--ink-muted)]/40"
                                      }`}
                                    />
                                  </button>
                                );
                              })}
                              {textValue(field.id) && (
                                <span className="ml-2 text-xs font-medium text-[var(--ink-muted)]">
                                  {textValue(field.id)} / 5
                                </span>
                              )}
                            </div>
                          ) : field.type === "checkbox" ? (
                            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-3 text-[12.5px] text-[var(--ink-muted)] transition-colors hover:border-[var(--line-strong)]">
                              <input
                                id={`input-${field.id}`}
                                type="checkbox"
                                checked={textValue(field.id) === "Yes"}
                                onChange={(e) =>
                                  setText(field.id, e.target.checked ? "Yes" : "")
                                }
                                className="mt-0.5 h-4 w-4 rounded accent-[var(--brand)]"
                              />
                              <span>{field.placeholder || "Yes, I agree"}</span>
                            </label>
                          ) : field.type === "file" ? (
                            <div>
                              <label
                                htmlFor={`input-${field.id}`}
                                onDragOver={(event) => {
                                  event.preventDefault();
                                  setDragging(field.id);
                                }}
                                onDragLeave={() => setDragging(null)}
                                onDrop={(event) => {
                                  event.preventDefault();
                                  setDragging(null);
                                  void uploadFiles(field, event.dataTransfer.files);
                                }}
                                className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-7 text-center transition-all duration-300 ${
                                  dragging === field.id
                                    ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                                    : error
                                      ? "border-red-300 bg-red-50/40"
                                      : "border-[var(--line-strong)] bg-[var(--bg)] hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]/40"
                                }`}
                              >
                                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
                                  {isUploading ? (
                                    <Loader2 className="h-5 w-5 animate-spin" />
                                  ) : (
                                    <Upload className="h-5 w-5" />
                                  )}
                                </span>
                                <span className="text-[12.5px] font-semibold text-[var(--ink)]">
                                  {isUploading
                                    ? "Uploading…"
                                    : field.multiple
                                      ? "Click to upload or drop files"
                                      : "Click to upload or drop a file"}
                                </span>
                                <span className="text-[10.5px] text-[var(--ink-muted)]">
                                  Images, PDFs, documents, ZIP · up to 10 MB each
                                </span>
                                <input
                                  id={`input-${field.id}`}
                                  type="file"
                                  multiple={Boolean(field.multiple)}
                                  accept={field.accept || undefined}
                                  onChange={(event) => {
                                    if (event.target.files) {
                                      void uploadFiles(field, event.target.files);
                                    }
                                    event.target.value = "";
                                  }}
                                  className="hidden"
                                />
                              </label>

                              {fieldFiles.length > 0 && (
                                <div className="mt-2 space-y-1.5">
                                  {fieldFiles.map((file) => (
                                    <div
                                      key={file.url}
                                      className="flex items-center gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2"
                                    >
                                      {file.type.startsWith("image/") ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                          src={file.url}
                                          alt={file.name}
                                          className="h-8 w-8 shrink-0 rounded object-cover"
                                        />
                                      ) : (
                                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[var(--brand-soft)] text-[var(--brand)]">
                                          <FileText className="h-4 w-4" />
                                        </span>
                                      )}
                                      <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[11.5px] font-semibold text-[var(--ink)]">
                                          {file.name}
                                        </span>
                                        <span className="block text-[10px] text-[var(--ink-muted)]">
                                          {formatBytes(file.size)}
                                        </span>
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => removeFile(field.id, file.url)}
                                        aria-label={`Remove ${file.name}`}
                                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors hover:bg-red-50 hover:text-red-600"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {field.multiple && (
                                <p className="mt-1.5 text-[10px] text-[var(--ink-muted)]">
                                  {fieldFiles.length} of {MAX_FILES} files attached
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="relative">
                              {field.type === "url" && (
                                <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                              )}
                              {field.type === "record_link" && (
                                <ArrowLeftRight className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                              )}
                              {field.type === "user" && (
                                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                              )}
                              {field.type === "currency" && (
                                <DollarSign className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                              )}
                              {field.type === "duration" && (
                                <Clock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                              )}
                              {field.type === "barcode" && (
                                <ScanBarcode className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                              )}
                              {field.type === "percent" && (
                                <Percent className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                              )}
                              <input
                                id={`input-${field.id}`}
                                type={
                                  field.type === "url"
                                    ? "url"
                                    : field.type === "date"
                                      ? "date"
                                      : field.type === "currency" ||
                                          field.type === "percent" ||
                                          field.type === "number"
                                        ? "number"
                                        : field.type === "email" || field.type === "tel"
                                          ? field.type
                                          : "text"
                                }
                                step={
                                  field.type === "currency" || field.type === "percent"
                                    ? "any"
                                    : undefined
                                }
                                min={field.type === "percent" ? "0" : undefined}
                                max={field.type === "percent" ? "100" : undefined}
                                required={field.required}
                                value={textValue(field.id)}
                                onChange={(e) => setText(field.id, e.target.value)}
                                placeholder={
                                  field.placeholder ||
                                  (field.type === "duration"
                                    ? "e.g. 1h 30m"
                                    : field.type === "barcode"
                                      ? "Enter or scan code"
                                      : field.type === "record_link"
                                        ? "Record ID or reference"
                                        : undefined)
                                }
                                aria-invalid={Boolean(error)}
                                className={`w-full rounded-xl border bg-[var(--bg)] py-3 text-[13.5px] text-[var(--ink)] outline-none transition-all placeholder:text-[var(--ink-muted)]/70 focus:border-[var(--brand)] focus:ring-4 focus:ring-[rgba(46,133,254,0.12)] ${
                                  ["url", "record_link", "user", "currency", "duration", "barcode"].includes(
                                    field.type
                                  )
                                    ? "pl-10 pr-3.5"
                                    : field.type === "percent"
                                      ? "pl-3.5 pr-10"
                                      : "px-3.5"
                                } ${field.type === "barcode" ? "font-mono" : ""} ${
                                  error ? "border-red-400" : "border-[var(--line)]"
                                }`}
                              />
                            </div>
                          )}
                        </div>

                        {error && (
                          <p className="mt-1.5 text-[11px] font-medium text-red-600">
                            {error}
                          </p>
                        )}
                      </motion.div>
                    );
                  })}
                </motion.div>

                {formError && (
                  <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11.5px] font-medium text-red-700">
                    {formError}
                  </p>
                )}

                {isMultiPage ? (
                  <div className="mt-6 flex items-center justify-between gap-3">
                    {pageIndex > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setFormError(null);
                          setPageIndex((i) => Math.max(0, i - 1));
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--bg)] px-5 py-3 text-[13px] font-semibold text-[var(--ink)] transition hover:border-[var(--line-strong)]"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        Previous
                      </button>
                    ) : (
                      <div />
                    )}

                    {pageIndex < pages.length - 1 ? (
                      <button
                        type="button"
                        onClick={handleNextPage}
                        className="group inline-flex items-center gap-2 rounded-full bg-[var(--brand)] px-6 py-3 text-[13px] font-semibold text-white shadow-[0_14px_30px_rgba(46,133,254,0.24)] transition-all duration-300 hover:-translate-y-0.5 hover:brightness-110"
                      >
                        Next
                        <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={submitting || uploadingTotal > 0}
                        className="group inline-flex items-center justify-center gap-2 rounded-full bg-[var(--brand)] px-6 py-3 text-[13px] font-semibold text-white shadow-[0_14px_30px_rgba(46,133,254,0.24)] transition-all duration-300 hover:-translate-y-0.5 hover:brightness-110 disabled:translate-y-0 disabled:opacity-60"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Submitting…
                          </>
                        ) : (
                          <>
                            {uploadingTotal > 0
                              ? "Waiting for uploads…"
                              : retry ? "Try again" : "Submit response"}
                            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting || uploadingTotal > 0}
                    className="group mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--brand)] px-6 py-3.5 text-[13px] font-semibold text-white shadow-[0_14px_30px_rgba(46,133,254,0.24)] transition-all duration-300 hover:-translate-y-0.5 hover:brightness-110 disabled:translate-y-0 disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Submitting…
                      </>
                    ) : (
                      <>
                        {uploadingTotal > 0
                          ? "Waiting for uploads…"
                          : retry ? "Try again" : "Submit response"}
                        <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
                      </>
                    )}
                  </button>
                )}

                <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[10.5px] text-[var(--ink-muted)]">
                  <Paperclip className="h-3 w-3" />
                  You’ll see a confirmation as soon as this is submitted.
                </p>
              </form>
            )}
          </motion.section>
        </div>

        <footer className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-[var(--line)] pt-6 text-[11px] text-[var(--ink-muted)] sm:flex-row">
          <p>µLearn CHN · College of Engineering Chengannur</p>
          <div className="flex items-center gap-4">
            <a
              href="https://www.instagram.com/mulearn.chn"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--brand)]"
            >
              <Instagram className="h-3.5 w-3.5" />
              Instagram
            </a>
            <a
              href="https://mulearn.org"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[var(--brand)]"
            >
              mulearn.org
              <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </footer>
      </main>
    </div>
  );
}
