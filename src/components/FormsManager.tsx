"use client";

import { useDashboardActions } from "./useDashboardActions";

import { useRef, useState } from "react";
import {
  AlignLeft,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronDown,
  CircleDot,
  Clock,
  Copy,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Hash,
  Link2,
  ListChecks,
  Mail,
  Paperclip,
  Pencil,
  Percent,
  Phone,
  Plus,
  ScanBarcode,
  Search,
  Star,
  Trash2,
  Type,
  Upload,
  User,
  X,
  type LucideIcon,
} from "lucide-react";
import { ImageUploadInput } from "./ImageUploadInput";
import {
  isUploadedFile,
  normalizeSlug,
  type FormAnswer,
  type FormField,
  type FormFieldType,
  type PortalEvent,
  type RsvpForm,
  type RsvpResponse,
  type UploadedFile,
} from "@/lib/types";

type FieldTypeMeta = {
  type: FormFieldType;
  label: string;
  hint: string;
  icon: LucideIcon;
};

const FIELD_TYPES: FieldTypeMeta[] = [
  { type: "record_link", label: "Link to another record", hint: "Reference ID or linked record", icon: ArrowLeftRight },
  { type: "text", label: "Single line text", hint: "Name, college, one-line answer", icon: Type },
  { type: "textarea", label: "Long text", hint: "Paragraph or explanation", icon: AlignLeft },
  { type: "file", label: "Attachment", hint: "PDF, image, DOC, ZIP — any file", icon: Paperclip },
  { type: "checkbox", label: "Checkbox", hint: "Single tick or check all that apply", icon: CheckSquare },
  { type: "multiselect", label: "Multiple select", hint: "Pick multiple tags or choices", icon: ListChecks },
  { type: "select", label: "Single select", hint: "Pick one from a dropdown list", icon: ChevronDown },
  { type: "radio", label: "Radio choice", hint: "Visible single-choice options", icon: CircleDot },
  { type: "user", label: "User", hint: "Member name, handle, or collaborator", icon: User },
  { type: "date", label: "Date", hint: "Calendar date picker", icon: CalendarDays },
  { type: "tel", label: "Phone number", hint: "Contact number", icon: Phone },
  { type: "email", label: "Email", hint: "Validated email address", icon: Mail },
  { type: "url", label: "URL", hint: "Google Drive, Docs, portfolio", icon: Link2 },
  { type: "number", label: "Number", hint: "Numeric value", icon: Hash },
  { type: "currency", label: "Currency", hint: "Monetary amount", icon: DollarSign },
  { type: "percent", label: "Percent", hint: "Percentage value (0–100%)", icon: Percent },
  { type: "duration", label: "Duration", hint: "Time length (e.g. 1h 30m)", icon: Clock },
  { type: "rating", label: "Rating", hint: "1 to 5 star rating", icon: Star },
  { type: "barcode", label: "Barcode", hint: "Barcode, QR, or ID code", icon: ScanBarcode },
];

const OPTION_FIELD_TYPES: FormFieldType[] = ["select", "radio", "checkbox", "multiselect"];
const TEXT_PLACEHOLDER_TYPES: FormFieldType[] = [
  "record_link",
  "text",
  "textarea",
  "user",
  "email",
  "tel",
  "url",
  "number",
  "currency",
  "percent",
  "duration",
  "barcode",
];

function typeMeta(type: FormFieldType): FieldTypeMeta {
  return FIELD_TYPES.find((item) => item.type === type) ?? FIELD_TYPES[1];
}

function newField(type: FormFieldType): FormField {
  const hasOptions = OPTION_FIELD_TYPES.includes(type);
  return {
    id: `field_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    label: "",
    type,
    required: false,
    placeholder: "",
    helpText: "",
    options: hasOptions ? ["Option 1", "Option 2"] : undefined,
    multiple: type === "file" ? true : undefined,
  };
}

function formatBytes(bytes: number): string {
  if (!bytes) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileAnswer({ file }: { file: UploadedFile }) {
  const isImage = file.type.startsWith("image/");
  return (
    <a
      href={file.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group/file inline-flex max-w-[210px] items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-1.5 text-[11px] font-medium text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
      title={file.name}
    >
      {isImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={file.url}
          alt={file.name}
          className="h-7 w-7 shrink-0 rounded object-cover"
        />
      ) : (
        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[var(--brand-soft)] text-[var(--brand)]">
          <FileText className="h-3.5 w-3.5" />
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate">{file.name}</span>
        <span className="block text-[9.5px] font-normal text-[var(--ink-muted)]">
          {formatBytes(file.size)}
        </span>
      </span>
    </a>
  );
}

function AnswerCell({
  value,
  field,
}: {
  value: FormAnswer | undefined;
  field: FormField;
}) {
  if (value === undefined || value === null || value === "") {
    return <span className="text-[var(--ink-muted)]">—</span>;
  }

  if (isUploadedFile(value)) return <FileAnswer file={value} />;

  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-[var(--ink-muted)]">—</span>;
    if (value.every(isUploadedFile)) {
      return (
        <div className="flex flex-col gap-1.5">
          {value.map((file) => (
            <FileAnswer key={file.url} file={file} />
          ))}
        </div>
      );
    }
    return <span>{value.join(", ")}</span>;
  }

  if (field.type === "url") {
    return (
      <a
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex max-w-[220px] items-center gap-1.5 text-[var(--brand)] hover:underline"
      >
        <Link2 className="h-3 w-3 shrink-0" />
        <span className="truncate">{value}</span>
      </a>
    );
  }

  return <span className="whitespace-pre-wrap">{value}</span>;
}

type FormListProps = {
  events: Pick<PortalEvent, "id" | "title" | "status" | "event_month" | "event_date_label">[];
  rootDomain: string;
  defaultEventId?: string;
};

export function FormsManager({ initialForms, ...props }: FormListProps & { initialForms: RsvpForm[] }) {
  const [forms, setForms] = useState(initialForms);
  const actions = useDashboardActions();
  return (
    <>
      {actions.notice}
      <FormsPanel {...props} store={{ forms, setForms, actions }} />
    </>
  );
}

// Inside an event, the settings tab and form editor share the same pending
// requests and confirmed state, even when the user switches tabs mid-save.
export function FormsPanel({
  store,
  events,
  rootDomain,
  defaultEventId,
}: FormListProps & {
  store: {
    forms: RsvpForm[];
    setForms: React.Dispatch<React.SetStateAction<RsvpForm[]>>;
    actions: ReturnType<typeof useDashboardActions>;
  };
}) {
  const { forms, setForms, actions } = store;
  const [showBuilder, setShowBuilder] = useState(false);
  const [formFilter, setFormFilter] = useState<"all" | "data_collection" | "event">("all");
  const [listSearch, setListSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventId, setEventId] = useState(defaultEventId ?? "");
  const [formPurpose, setFormPurpose] = useState<"event" | "data_collection">(
    defaultEventId ? "event" : "data_collection"
  );
  const [slug, setSlug] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [organizedBy, setOrganizedBy] = useState("µLearn CHN");
  const [organizerLogoUrl, setOrganizerLogoUrl] = useState("");
  const [accentColor, setAccentColor] = useState("");
  const [maxResponses, setMaxResponses] = useState("");
  const [fields, setFields] = useState<FormField[]>([]);
  const [multiPage, setMultiPage] = useState(false);
  const [activePage, setActivePage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [fieldSearch, setFieldSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackTone, setFeedbackTone] = useState<"ok" | "error">("ok");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [inspectingForm, setInspectingForm] = useState<RsvpForm | null>(null);
  const [responses, setResponses] = useState<RsvpResponse[]>([]);
  const responseRequest = useRef<AbortController | null>(null);
  const [responseError, setResponseError] = useState(false);
  const [loadingResponses, setLoadingResponses] = useState(false);

  const rootHost = rootDomain.replace(/^https?:\/\//, "");
  const proto = rootHost.startsWith("localhost") ? "http" : "https";

  const buildSubdomainUrl = (sub: string) => `${proto}://${sub}.${rootHost}`;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setFeedback("Copy failed — select the link manually.");
      setFeedbackTone("error");
    }
  };

  const resetBuilder = () => {
    setEditingId(null);
    setShowBuilder(false);
    setTitle("");
    setDescription("");
    setEventId(defaultEventId ?? "");
    setFormPurpose(defaultEventId ? "event" : "data_collection");
    setSlug("");
    setBannerUrl("");
    setOrganizedBy("µLearn CHN");
    setOrganizerLogoUrl("");
    setAccentColor("");
    setMaxResponses("");
    setFields([]);
    setMultiPage(false);
    setActivePage(1);
    setTotalPages(1);
  };

  const startEdit = (form: RsvpForm) => {
    setEditingId(form.id);
    setShowBuilder(true);
    setTitle(form.title);
    setDescription(form.description ?? "");
    setEventId(form.event_id ?? "");
    setFormPurpose(form.event_id ? "event" : "data_collection");
    setSlug(form.subdomain_slug);
    setBannerUrl(form.banner_url ?? "");
    setOrganizedBy(form.organized_by || "µLearn CHN");
    setOrganizerLogoUrl(form.organizer_logo_url ?? "");
    setAccentColor(form.accent_color ?? "");
    setMaxResponses(form.max_responses ? String(form.max_responses) : "");
    const loadedFields = form.fields ?? [];
    setFields(loadedFields);
    const maxP = Math.max(1, ...loadedFields.map((f) => f.page ?? 1));
    setMultiPage(maxP > 1);
    setTotalPages(maxP);
    setActivePage(1);
    setFeedback(null);
    document.getElementById("form-builder")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const addField = (type: FormFieldType) => {
    setFields((prev) => [
      ...prev,
      { ...newField(type), page: multiPage ? activePage : undefined },
    ]);
  };

  const updateField = (index: number, patch: Partial<FormField>) => {
    setFields((prev) =>
      prev.map((field, i) => (i === index ? { ...field, ...patch } : field))
    );
  };

  const moveField = (index: number, direction: -1 | 1) => {
    setFields((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removeField = (index: number) => {
    setFields((prev) => prev.filter((_, i) => i !== index));
  };

  const addOption = (fieldIndex: number) => {
    const field = fields[fieldIndex];
    updateField(fieldIndex, {
      options: [...(field.options ?? []), `Option ${(field.options?.length ?? 0) + 1}`],
    });
  };

  const updateOption = (fieldIndex: number, optionIndex: number, value: string) => {
    const field = fields[fieldIndex];
    const options = [...(field.options ?? [])];
    options[optionIndex] = value;
    updateField(fieldIndex, { options });
  };

  const removeOption = (fieldIndex: number, optionIndex: number) => {
    const field = fields[fieldIndex];
    updateField(fieldIndex, {
      options: (field.options ?? []).filter((_, i) => i !== optionIndex),
    });
  };

  const validateFields = (): string | null => {
    for (const [index, field] of fields.entries()) {
      if (!field.label.trim()) {
        return `Question ${index + 1} needs a label.`;
      }
      if (
        (field.type === "select" ||
          field.type === "radio" ||
          field.type === "multiselect" ||
          (field.type === "checkbox" && field.options?.some(option => option.trim()))) &&
        (field.options ?? []).filter((option) => option.trim()).length < 2
      ) {
        return `“${field.label}” needs at least two options.`;
      }
    }
    return null;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setFeedbackTone("ok");

    if (!title.trim()) {
      setFeedback("Give the form a title.");
      setFeedbackTone("error");
      return;
    }

    const fieldError = validateFields();
    if (fieldError) {
      setFeedback(fieldError);
      setFeedbackTone("error");
      return;
    }

    setSaving(true);
    try {
      const finalSlug = normalizeSlug(slug || title);
      const payload = {
        title: title.trim(),
        description,
        event_id: formPurpose === "event" ? eventId || null : null,
        subdomain_slug: finalSlug,
        banner_url: bannerUrl || null,
        organized_by: organizedBy.trim() || "µLearn CHN",
        organizer_logo_url: organizerLogoUrl.trim() || null,
        accent_color: accentColor.trim() || null,
        max_responses: maxResponses ? Number(maxResponses) : null,
        fields: fields.map((field) => ({
          ...field,
          label: field.label.trim(),
          helpText: field.helpText?.trim() || undefined,
          placeholder: field.placeholder?.trim() || undefined,
          options:
            field.type === "select" ||
            field.type === "radio" ||
            field.type === "checkbox" ||
            field.type === "multiselect"
              ? (field.options ?? []).map((option) => option.trim()).filter(Boolean)
              : undefined,
        })),
      };

      const res = await fetch(editingId ? `/api/forms/${editingId}` : "/api/forms", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingId ? payload : { ...payload, is_open: true }
        ),
      });
      const data = (await res.json()) as { form?: RsvpForm; error?: string };
      if (!res.ok || !data.form) {
        throw new Error(data.error || "Could not save the form.");
      }

      if (editingId) {
        setForms((prev) =>
          prev.map((form) =>
            form.id === editingId
              ? {
                  ...data.form!,
                  response_count:
                    form.response_count ?? data.form!.response_count ?? 0,
                }
              : form
          )
        );
        setFeedback("Form updated. The public page is already using the new questions.");
      } else {
        setForms((prev) => [{ ...data.form!, response_count: 0 }, ...prev]);
        setFeedback("Form created. Share the link and start collecting responses.");
      }
      setFeedbackTone("ok");
      resetBuilder();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not save the form.");
      setFeedbackTone("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    if (!confirm("Delete this form and every response collected through it?")) return;
    actions.remove(id, "/api/forms/" + id, () => {
      setForms((prev) => prev.filter((form) => form.id !== id));
      setInspectingForm((current) => current?.id === id ? null : current);
      if (editingId === id) resetBuilder();
    });
  };

  const openResponses = async (form: RsvpForm) => {
    responseRequest.current?.abort();
    const controller = new AbortController();
    responseRequest.current = controller;
    setInspectingForm(form);
    setLoadingResponses(true);
    setResponseError(false);
    setResponses([]);
    try {
      const res = await fetch("/api/forms/" + form.id, { signal: controller.signal });
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (!Array.isArray(data.responses)) throw new Error();
      if (!controller.signal.aborted) setResponses(data.responses);
    } catch {
      if (!controller.signal.aborted) setResponseError(true);
    } finally {
      if (!controller.signal.aborted) setLoadingResponses(false);
    }
  };

  const eventName = (id: string | null) =>
    events.find((event) => event.id === id)?.title ?? null;

  const filteredForms = forms.filter((form) => {
    if (formFilter === "data_collection" && form.event_id) return false;
    if (formFilter === "event" && !form.event_id) return false;
    const q = listSearch.trim().toLowerCase();
    if (!q) return true;
    const evTitle = eventName(form.event_id)?.toLowerCase() ?? "";
    return (
      form.title.toLowerCase().includes(q) ||
      form.subdomain_slug.toLowerCase().includes(q) ||
      (form.organized_by ?? "").toLowerCase().includes(q) ||
      evTitle.includes(q)
    );
  });

  const TILE_COLORS = [
    "#16A34A",
    "#0EA5E9",
    "#2563EB",
    "#D97706",
    "#7C3AED",
    "#E11D48",
    "#059669",
  ];

  const tileColorFor = (form: RsvpForm, idx: number) =>
    form.accent_color || TILE_COLORS[idx % TILE_COLORS.length];

  const monogramFor = (name: string) => {
    const clean = name.trim().replace(/[^a-zA-Z0-9 ]/g, "");
    if (!clean) return "Fm";
    const words = clean.split(/\s+/);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).replace(/^./, (c) => c.toUpperCase());
    }
    return clean.slice(0, 2).replace(/^./, (c) => c.toUpperCase());
  };

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* Top Action & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {!defaultEventId && (
            <select
              aria-label="Filter forms by type"
              value={formFilter}
              onChange={(e) =>
                setFormFilter(e.target.value as "all" | "data_collection" | "event")
              }
              className="rounded-xl border border-[var(--line)] bg-[var(--bg-elev)] px-3 py-2 text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--brand)]"
            >
              <option value="all">All ({forms.length})</option>
              <option value="data_collection">
                Data Collection ({forms.filter((f) => !f.event_id).length})
              </option>
              <option value="event">
                Event RSVP ({forms.filter((f) => Boolean(f.event_id)).length})
              </option>
            </select>
          )}

          <div className="relative w-full sm:w-52">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder="Search forms..."
              className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg-elev)] py-2 pl-8 pr-3 text-xs outline-none focus:border-[var(--brand)]"
            />
          </div>
        </div>

        {!showBuilder && !editingId && (
          <button
            type="button"
            onClick={() => {
              resetBuilder();
              setShowBuilder(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--line-strong)] bg-[var(--pool)] px-4 py-2.5 text-xs font-semibold text-white shadow-[3px_3px_0_var(--line-strong)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            {defaultEventId ? "Create Event RSVP Form" : "New Data Collection Form"}
          </button>
        )}
      </div>

      {/* Builder */}
      {(showBuilder || editingId) && (
      <form
        id="form-builder"
        onSubmit={handleSave}
        className="scroll-mt-32 overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] shadow-[var(--shadow)]"
      >
        <div className="border-b border-[var(--line)] bg-[var(--bg-soft)]/60 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
                {editingId ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                  {editingId
                    ? "Edit this form"
                    : defaultEventId
                      ? "Create Event RSVP Form"
                      : "Create Data Collection Form"}
                </h2>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  {defaultEventId
                    ? "Linked directly to this event."
                    : "Standalone data collection form. Event-specific RSVP forms are created inside each event’s dashboard."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={resetBuilder}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-1.5 text-[11px] font-semibold text-[var(--ink-muted)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
            >
              <X className="h-3 w-3" />
              {editingId ? "Stop editing" : "Close"}
            </button>
          </div>
        </div>

        <div className="space-y-7 p-5 sm:p-6">
          {/* Step 1 */}
          <section>
            <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink-muted)]">
              1 · The basics
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Form title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (!editingId) setSlug(normalizeSlug(e.target.value));
                  }}
                  placeholder="Build with AI — Registration"
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Form link
                </label>
                <div className="flex items-center overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--bg)] focus-within:border-[var(--brand)]">
                  <span className="max-w-[46%] truncate border-r border-[var(--line)] bg-[var(--bg-soft)] px-3 py-2.5 text-xs font-medium text-[var(--ink-muted)]">
                    {proto}://
                  </span>
                  <input
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => setSlug(normalizeSlug(e.target.value))}
                    placeholder="buildwithai"
                    className="w-full bg-transparent px-3 py-2.5 text-sm outline-none"
                  />
                  <span className="max-w-[34%] truncate border-l border-[var(--line)] bg-[var(--bg-soft)] px-3 py-2.5 text-right text-xs font-medium text-[var(--ink-muted)]">
                    .{rootHost}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Form type
                </label>
                {defaultEventId ? (
                  <p className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ink)]">
                    Event RSVP · {eventName(defaultEventId) || "Linked Event"}
                  </p>
                ) : editingId && formPurpose === "event" ? (
                  <select
                    value={eventId}
                    onChange={(e) => setEventId(e.target.value)}
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
                  >
                    <option value="">No event linked</option>
                    {events.map((event) => (
                      <option key={event.id} value={event.id}>
                        {event.title} · {event.event_month} {event.event_date_label} ({event.status})
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                    Standalone Data Collection form. (Event RSVP forms are created from each event&apos;s dashboard.)
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Maximum responses
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxResponses}
                  onChange={(e) => setMaxResponses(e.target.value)}
                  placeholder="Leave blank for unlimited"
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Intro text
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Venue, schedule, what to bring — shown above the questions."
                className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
              />
            </div>

            {/* Organized By & Branding Customization (Event RSVP forms only) */}
            {(Boolean(defaultEventId) || (Boolean(editingId) && formPurpose === "event")) && (
              <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)]/50 p-4">
                <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                  Organized By &amp; Form Customization
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                      Organized By
                    </label>
                    <input
                      type="text"
                      value={organizedBy}
                      onChange={(e) => setOrganizedBy(e.target.value)}
                      placeholder="µLearn CHN"
                      className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg-elev)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
                    />
                    <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                      Defaults to µLearn CHN. Add partner orgs like &ldquo;µLearn CHN × IEEE SB CEC&rdquo;.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                      Form Accent Color
                    </label>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {[
                        { label: "Default", value: "" },
                        { label: "Pool Blue", value: "#1B5FD0" },
                        { label: "Coral", value: "#FF5E4D" },
                        { label: "Violet", value: "#7C3AED" },
                        { label: "Emerald", value: "#10B981" },
                        { label: "Amber", value: "#D97706" },
                      ].map((swatch) => {
                        const active = accentColor === swatch.value;
                        return (
                          <button
                            key={swatch.label}
                            type="button"
                            onClick={() => setAccentColor(swatch.value)}
                            title={swatch.label}
                            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold transition ${
                              active
                                ? "border-[var(--ink)] bg-[var(--bg-elev)] text-[var(--ink)] shadow-sm"
                                : "border-[var(--line)] bg-[var(--bg-elev)]/70 text-[var(--ink-muted)] hover:border-[var(--line-strong)]"
                            }`}
                          >
                            {swatch.value && (
                              <span
                                className="h-3 w-3 rounded-full"
                                style={{ backgroundColor: swatch.value }}
                              />
                            )}
                            <span>{swatch.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <ImageUploadInput
                    label="Collaborator Organization Logo (optional — shown alongside µLearn CHN)"
                    folder="mulearn-chn/organizers"
                    value={organizerLogoUrl}
                    onChange={setOrganizerLogoUrl}
                  />
                </div>
              </div>
            )}

            <div className="mt-4">
              <ImageUploadInput
                label="Banner image (optional)"
                folder="mulearn-chn/forms"
                value={bannerUrl}
                onChange={setBannerUrl}
              />
            </div>
          </section>

          {/* Step 2 */}
          <section className="border-t border-[var(--line)] pt-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink-muted)]">
                  2 · Questions
                </p>
                <h3 className="mt-1 font-display text-base font-semibold text-[var(--ink)]">
                  {fields.length === 0
                    ? "Add your first question"
                    : `${fields.length} question${fields.length === 1 ? "" : "s"}`}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--bg)] px-3 py-1 text-[11px] font-semibold text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={multiPage}
                    onChange={(e) => {
                      const on = e.target.checked;
                      setMultiPage(on);
                      if (!on) {
                        setActivePage(1);
                        setTotalPages(1);
                        setFields((prev) =>
                          prev.map((f) => ({ ...f, page: undefined }))
                        );
                      } else if (totalPages < 2) {
                        setTotalPages(2);
                      }
                    }}
                    className="h-3.5 w-3.5 accent-[var(--brand)]"
                  />
                  Split into multiple pages
                </label>
                <span className="rounded-full border border-[var(--line)] bg-[var(--bg)] px-3 py-1 text-[10px] font-medium text-[var(--ink-muted)]">
                  Name, email and every field are fully manual
                </span>
              </div>
            </div>

            {/* Multi-page tabs (only when enabled) */}
            {multiPage && (
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                  const count = fields.filter((f) => (f.page ?? 1) === pageNum).length;
                  const active = activePage === pageNum;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setActivePage(pageNum)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                          : "border-[var(--line)] bg-[var(--bg)] text-[var(--ink-muted)] hover:border-[var(--line-strong)]"
                      }`}
                    >
                      <span>Page {pageNum}</span>
                      <span className="rounded-full bg-[var(--bg-elev)] px-1.5 py-0.5 text-[10px]">
                        {count}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    const next = totalPages + 1;
                    setTotalPages(next);
                    setActivePage(next);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-dashed border-[var(--line-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)] transition hover:bg-[var(--brand-soft)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Page
                </button>
              </div>
            )}

            {fields.length === 0 && (
              <div className="rounded-2xl border border-dashed border-[var(--line-strong)] bg-[var(--bg)] px-6 py-8 text-center">
                <span className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
                  <Plus className="h-5 w-5" />
                </span>
                <p className="mt-3 text-sm font-semibold text-[var(--ink)]">
                  Nothing is pre-filled
                </p>
                <p className="mx-auto mt-1 max-w-[360px] text-[12px] leading-relaxed text-[var(--ink-muted)]">
                  Pick the fields you need from the palette below. File upload questions
                  accept images, PDFs, documents, archives — any file.
                </p>
              </div>
            )}

            <div className="space-y-3">
              {fields.map((field, index) => {
                if (multiPage && (field.page ?? 1) !== activePage) return null;
                const meta = typeMeta(field.type);
                const Icon = meta.icon;
                const hasOptions = OPTION_FIELD_TYPES.includes(field.type);
                return (
                  <div
                    key={field.id}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 transition-colors hover:border-[var(--line-strong)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand)]">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                          Question {String(index + 1).padStart(2, "0")} · {meta.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        {multiPage && totalPages > 1 && (
                          <select
                            aria-label="Question page"
                            value={field.page ?? 1}
                            onChange={(e) =>
                              updateField(index, { page: Number(e.target.value) })
                            }
                            className="mr-1 rounded-lg border border-[var(--line)] bg-[var(--bg-elev)] px-2 py-1 text-[11px] font-semibold text-[var(--ink)]"
                          >
                            {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                              (p) => (
                                <option key={p} value={p}>
                                  Page {p}
                                </option>
                              )
                            )}
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => moveField(index, -1)}
                          disabled={index === 0}
                          aria-label="Move question up"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-soft)] hover:text-[var(--brand)] disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveField(index, 1)}
                          disabled={index === fields.length - 1}
                          aria-label="Move question down"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-soft)] hover:text-[var(--brand)] disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeField(index)}
                          aria-label="Remove question"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-red-500 transition-colors hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                          Question label
                        </label>
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) => updateField(index, { label: e.target.value })}
                          placeholder="e.g. Full name"
                          className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg-elev)] px-3 py-2 text-xs outline-none focus:border-[var(--brand)]"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                          Field type
                        </label>
                        <select
                          value={field.type}
                          onChange={(e) =>
                            updateField(index, {
                              type: e.target.value as FormFieldType,
                              options: OPTION_FIELD_TYPES.includes(
                                e.target.value as FormFieldType
                              )
                                ? field.options ?? ["Option 1", "Option 2"]
                                : undefined,
                              multiple:
                                e.target.value === "file" ? field.multiple ?? true : undefined,
                            })
                          }
                          className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg-elev)] px-3 py-2 text-xs outline-none focus:border-[var(--brand)]"
                        >
                          {FIELD_TYPES.map((item) => (
                            <option key={item.type} value={item.type}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                          Helper text
                        </label>
                        <input
                          type="text"
                          value={field.helpText ?? ""}
                          onChange={(e) => updateField(index, { helpText: e.target.value })}
                          placeholder="Shown under the question"
                          className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg-elev)] px-3 py-2 text-xs outline-none focus:border-[var(--brand)]"
                        />
                      </div>

                      {TEXT_PLACEHOLDER_TYPES.includes(field.type) ? (
                        <div>
                          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                            Placeholder
                          </label>
                          <input
                            type="text"
                            value={field.placeholder ?? ""}
                            onChange={(e) =>
                              updateField(index, { placeholder: e.target.value })
                            }
                            placeholder="Hint inside the input"
                            className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg-elev)] px-3 py-2 text-xs outline-none focus:border-[var(--brand)]"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                            Notes
                          </label>
                          <div className="flex h-[34px] items-center rounded-lg border border-dashed border-[var(--line)] px-3 text-[10.5px] text-[var(--ink-muted)]">
                            {field.type === "file"
                              ? "Accepts any file up to 10 MB — no setup needed."
                              : field.type === "date"
                                ? "Respondents pick a date from a calendar."
                                : meta.hint}
                          </div>
                        </div>
                      )}
                    </div>

                    {hasOptions && (
                      <div className="mt-3 rounded-xl border border-[var(--line)] bg-[var(--bg-elev)] p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                            Options
                          </span>
                          <button
                            type="button"
                            onClick={() => addOption(index)}
                            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--brand)] hover:underline"
                          >
                            <Plus className="h-3 w-3" />
                            Add option
                          </button>
                        </div>
                        <div className="space-y-1.5">
                          {(field.options ?? []).map((option, optionIndex) => (
                            <div key={optionIndex} className="flex items-center gap-2">
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand)]" />
                              <input
                                type="text"
                                value={option}
                                onChange={(e) =>
                                  updateOption(index, optionIndex, e.target.value)
                                }
                                placeholder={`Option ${optionIndex + 1}`}
                                className="w-full rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-[11px] outline-none focus:border-[var(--brand)]"
                              />
                              <button
                                type="button"
                                onClick={() => removeOption(index, optionIndex)}
                                aria-label="Remove option"
                                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--ink-muted)] hover:text-red-600"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-4">
                      <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[var(--ink)]">
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={(e) =>
                            updateField(index, { required: e.target.checked })
                          }
                          className="h-3.5 w-3.5 accent-[var(--brand)]"
                        />
                        Required
                      </label>

                      {field.type === "file" && (
                        <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[var(--ink)]">
                          <input
                            type="checkbox"
                            checked={Boolean(field.multiple)}
                            onChange={(e) =>
                              updateField(index, { multiple: e.target.checked })
                            }
                            className="h-3.5 w-3.5 accent-[var(--brand)]"
                          />
                          Allow multiple files
                        </label>
                      )}

                      <span className="ml-auto inline-flex items-center gap-1.5 text-[10px] text-[var(--ink-muted)]">
                        <Paperclip className="h-3 w-3" />
                        {meta.hint}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Palette */}
            <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)]/60 p-3.5">
              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                  Add a question ({FIELD_TYPES.length} field types)
                </p>
                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                  <input
                    type="text"
                    value={fieldSearch}
                    onChange={(e) => setFieldSearch(e.target.value)}
                    placeholder="Find a field type"
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg-elev)] py-1.5 pl-8 pr-7 text-[11px] text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                  />
                  {fieldSearch && (
                    <button
                      type="button"
                      onClick={() => setFieldSearch("")}
                      aria-label="Clear field search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {FIELD_TYPES.filter((item) => {
                  const q = fieldSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    item.label.toLowerCase().includes(q) ||
                    item.hint.toLowerCase().includes(q) ||
                    item.type.toLowerCase().includes(q)
                  );
                }).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => addField(item.type)}
                      className="group flex items-start gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg-elev)] p-2.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand)]"
                    >
                      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--brand-soft)] text-[var(--brand)]">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[11px] font-semibold text-[var(--ink)]">
                          {item.label}
                        </span>
                        <span className="mt-0.5 block text-[9.5px] leading-snug text-[var(--ink-muted)]">
                          {item.hint}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <div className="flex flex-col gap-3 border-t border-[var(--line)] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p
              className={`text-xs ${
                feedbackTone === "error"
                  ? "font-medium text-red-600"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              {feedback || "Forms generate a custom subdomain link and a /f/<slug> link."}
            </p>
            <div className="flex items-center gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetBuilder}
                  className="inline-flex items-center justify-center rounded-xl border border-[var(--line)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={saving || (!!editingId && actions.pending.has(editingId))}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
              >
                {saving ? (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                ) : editingId ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>
                  {saving
                    ? "Saving…"
                    : editingId
                      ? "Save changes"
                      : "Create form"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </form>
      )}

      {/* Unified Forms Grid */}
      <div className="space-y-4">
        {filteredForms.length === 0 && (
          <div className="rounded-3xl border border-dashed border-[var(--line)] bg-[var(--bg-elev)] px-6 py-12 text-center">
            <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-semibold text-[var(--ink)]">
              No forms found
            </p>
            <p className="mx-auto mt-1 max-w-[340px] text-[12px] text-[var(--ink-muted)]">
              {forms.length === 0
                ? "Create your first data collection form using the button above."
                : "Try clearing your search or switching the form filter."}
            </p>
          </div>
        )}

        <div className="grid min-w-0 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {filteredForms.map((form, idx) => {
          const subdomainUrl = buildSubdomainUrl(form.subdomain_slug);
          const sheetsOrigin =
            typeof window !== "undefined" ? window.location.origin : "";
          const sheetsFormula = `=IMPORTDATA("${sheetsOrigin}/api/forms/${form.id}/export?token=${form.export_token}&format=sheets")`;
          const linkedEvent = eventName(form.event_id);
          const linkedEventRecord = events.find((event) => event.id === form.event_id);
          const isAtCapacity =
            Boolean(form.max_responses) &&
            (form.response_count ?? 0) >= (form.max_responses ?? 0);
          const registerLive =
            Boolean(linkedEvent) &&
            form.is_open &&
            !isAtCapacity &&
            linkedEventRecord?.status === "published";

          return (
            <article
              key={form.id}
              className={`flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border bg-[var(--bg-elev)] p-4 shadow-[var(--shadow)] transition-all duration-200 hover:border-[var(--line-strong)] ${
                editingId === form.id
                  ? "border-[var(--brand)] ring-2 ring-[rgba(46,133,254,0.14)]"
                  : "border-[var(--line)]"
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-start gap-3">
                  <span
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-xl font-display text-lg font-bold text-white shadow-sm"
                    style={{ backgroundColor: tileColorFor(form, idx) }}
                  >
                    {monogramFor(form.title)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate font-display text-base font-bold text-[var(--ink)]">
                        {form.title}
                      </h3>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-semibold uppercase ${
                          form.is_open
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-[var(--bg-soft)] text-[var(--ink-muted)]"
                        }`}
                      >
                        {form.is_open ? "Open" : "Closed"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
                      {form.response_count ?? 0}
                      {form.max_responses ? ` / ${form.max_responses}` : ""} responses ·{" "}
                      {form.fields?.length ?? 0} Qs
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[var(--ink-muted)]">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--bg)] px-2 py-0.5 font-medium text-[var(--ink)]">
                      {form.organizer_logo_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={form.organizer_logo_url}
                          alt=""
                          className="h-3.5 w-3.5 rounded-full object-cover"
                        />
                      )}
                      {form.organized_by || "µLearn CHN"}
                    </span>
                    {linkedEvent ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-2 py-0.5 font-semibold text-[var(--brand)]">
                        <CalendarDays className="h-3 w-3" />
                        <span className="max-w-[140px] truncate">{linkedEvent}</span>
                        {registerLive && " · Live"}
                      </span>
                    ) : (
                      <span className="rounded-full bg-[var(--bg-soft)] px-2 py-0.5 font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        Data Collection
                      </span>
                    )}
                </div>

                  {form.description && (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                      {form.description}
                    </p>
                  )}

                  <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => copyText(`sub-${form.id}`, subdomainUrl)}
                      className="inline-flex w-full min-w-0 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 font-medium text-[var(--ink)] transition-colors hover:border-[var(--brand)]"
                    >
                      {copiedKey === `sub-${form.id}` ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 shrink-0 text-[var(--brand)]" />
                      )}
                      <span className="min-w-0 flex-1 truncate text-left">{subdomainUrl}</span>
                    </button>

                    <a
                      href={`/f/${form.subdomain_slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-2.5 py-1.5 font-medium text-[var(--brand)] transition-colors hover:bg-[var(--brand-soft)]"
                    >
                      <span>Open form</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--line)] pt-3">
                  <button
                    type="button"
                    disabled={actions.pending.has(form.id)}
                    onClick={() => startEdit(form)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] px-3 py-2 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => openResponses(form)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] px-3 py-2 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Responses
                  </button>

                  <a
                    href={`/api/forms/${form.id}/export`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] px-3 py-2 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </a>

                  <button
                    type="button"
                    onClick={() => copyText(`gs-${form.id}`, sheetsFormula)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-soft)] px-3 py-2 text-xs font-semibold text-[var(--brand)] transition hover:brightness-95"
                  >
                    {copiedKey === `gs-${form.id}` ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {copiedKey === `gs-${form.id}` ? "Copied!" : "Google Sheets"}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={actions.pending.has(form.id) || (saving && editingId === form.id)}
                    aria-busy={actions.pending.has(form.id)}
                    onClick={() => actions.toggleForm(form, setForms)}
                    className="rounded-xl border border-[var(--line)] px-3 py-2 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]"
                  >
                    {actions.pending.has(form.id) ? "Updating…" : form.is_open ? "Close form" : "Reopen form"}
                  </button>

                  <button
                    type="button"
                    disabled={actions.pending.has(form.id) || (saving && editingId === form.id)}
                    aria-busy={actions.pending.has(form.id)}
                    onClick={() => handleDelete(form.id)}
                    aria-label="Delete form"
                    className="rounded-xl border border-[var(--line)] p-2 text-red-600 transition-colors hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
            </article>
          );
        })}
        </div>
      </div>

      {/* Responses */}
      {inspectingForm && (
        <div className="rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                Responses · {inspectingForm.title}
              </h3>
              <p className="text-xs text-[var(--ink-muted)]">
                File answers open in a new tab. Paste the copied Google Sheets
                formula into cell A1 for a live sheet, or download CSV anytime.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={`/api/forms/${inspectingForm.id}/export`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)]"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </a>
              <a
                href="https://sheets.new"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)]"
              >
                New Google Sheet
                <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={() => { responseRequest.current?.abort(); setInspectingForm(null); }}
                className="rounded-xl border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-muted)]"
              >
                Close
              </button>
            </div>
          </div>

          {loadingResponses ? (
            <p className="py-6 text-sm text-[var(--ink-muted)]">Loading responses…</p>
          ) : responseError ? (
            <p role="alert" className="py-6 text-sm">
              Could not load responses.{" "}
              <button type="button" className="underline" onClick={() => openResponses(inspectingForm)}>Try again</button>
            </p>
          ) : responses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--line)] px-6 py-8 text-center">
              <p className="text-sm font-semibold text-[var(--ink)]">No responses yet</p>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Share the form link to start collecting answers.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[var(--line)]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--line)] bg-[var(--bg-soft)] uppercase tracking-wider text-[var(--ink-muted)]">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3">Submitted</th>
                    {(inspectingForm.fields ?? []).map((field) => (
                      <th key={field.id} className="min-w-[140px] px-4 py-3">
                        {field.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {responses.map((response) => (
                    <tr key={response.id}>
                      <td className="whitespace-nowrap px-4 py-3 text-[var(--ink-muted)]">
                        {new Date(response.submitted_at).toLocaleString()}
                      </td>
                      {(inspectingForm.fields ?? []).map((field) => (
                        <td key={field.id} className="px-4 py-3 text-[var(--ink)]">
                          <AnswerCell
                            value={response.answers?.[field.id]}
                            field={field}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
