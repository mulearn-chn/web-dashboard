"use client";

import { useState } from "react";
import { CalendarDays, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { ImageUploadInput } from "./ImageUploadInput";
import type { EventStatus, PortalEvent } from "@/lib/types";

const EMPTY_FORM = {
  title: "",
  tag: "Workshop",
  academic_year: "2025-26",
  event_month: "Apr",
  event_date_label: "06-07",
  event_sort_date: new Date().toISOString().slice(0, 10),
  description: "",
  poster_url: "",
  is_featured: false,
  status: "published" as EventStatus,
};

export function EventsManager({ initialEvents }: { initialEvents: PortalEvent[] }) {
  const [events, setEvents] = useState<PortalEvent[]>(initialEvents);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const startEdit = (ev: PortalEvent) => {
    setEditingId(ev.id);
    setForm({
      title: ev.title,
      tag: ev.tag,
      academic_year: ev.academic_year,
      event_month: ev.event_month,
      event_date_label: ev.event_date_label,
      event_sort_date: ev.event_sort_date,
      description: ev.description,
      poster_url: ev.poster_url,
      is_featured: ev.is_featured,
      status: ev.status,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.poster_url) {
      setFeedback("Add an event poster first.");
      return;
    }
    setSaving(true);
    setFeedback(null);

    try {
      const endpoint = editingId ? `/api/events/${editingId}` : "/api/events";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { event?: PortalEvent; error?: string };
      if (!res.ok || !data.event) {
        throw new Error(data.error || "Could not save event.");
      }

      if (editingId) {
        setEvents((prev) => prev.map((x) => (x.id === editingId ? data.event! : x)));
        setFeedback("Event updated.");
      } else {
        setEvents((prev) => [data.event!, ...prev]);
        setFeedback("Event published.");
      }
      resetForm();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this event?")) return;
    const res = await fetch(`/api/events/${id}`, { method: "DELETE" });
    if (res.ok) {
      setEvents((prev) => prev.filter((e) => e.id !== id));
    }
  };

  return (
    <div className="space-y-8">
      <form
        id="event-form"
        onSubmit={handleSubmit}
        className="scroll-mt-32 rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6"
      >
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
            {editingId ? "Edit Event" : "Add New Event"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-[var(--brand)] hover:underline"
            >
              Cancel editing
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Event Title
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Build with AI"
              className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Category Tag
            </label>
            <input
              type="text"
              required
              value={form.tag}
              onChange={(e) => setForm({ ...form, tag: e.target.value })}
              placeholder="Hackathon / Workshop"
              className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Academic Year
            </label>
            <input
              type="text"
              required
              value={form.academic_year}
              onChange={(e) => setForm({ ...form, academic_year: e.target.value })}
              placeholder="2025-26"
              className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Month Label
            </label>
            <input
              type="text"
              required
              value={form.event_month}
              onChange={(e) => setForm({ ...form, event_month: e.target.value })}
              placeholder="Apr"
              className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Date Label
            </label>
            <input
              type="text"
              required
              value={form.event_date_label}
              onChange={(e) => setForm({ ...form, event_date_label: e.target.value })}
              placeholder="06-07"
              className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Sort Date
            </label>
            <input
              type="date"
              required
              value={form.event_sort_date}
              onChange={(e) => setForm({ ...form, event_sort_date: e.target.value })}
              className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
            />
          </div>
        </div>

        <div className="mt-4">
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Description
          </label>
          <textarea
            rows={3}
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe the session, outcomes, and highlights..."
            className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
          />
        </div>

        <div className="mt-4">
          <ImageUploadInput
            label="Event poster"
            folder="mulearn-chn/events"
            value={form.poster_url}
            onChange={(url) => setForm({ ...form, poster_url: url })}
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--line)] pt-4">
          <div className="flex flex-wrap items-center gap-5">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
              <input
                type="checkbox"
                checked={form.is_featured}
                onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                className="h-4 w-4 accent-[var(--brand)]"
              />
              Featured on main page
            </label>

            <select
              value={form.status}
              onChange={(e) =>
                setForm({ ...form, status: e.target.value as EventStatus })
              }
              className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)]"
            >
              <option value="published">Published</option>
              <option value="archived">Archived</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            <span>{saving ? "Saving..." : editingId ? "Save Changes" : "Publish Event"}</span>
          </button>
        </div>

        {feedback && (
          <p className="mt-3 text-xs font-medium text-[var(--brand)]">{feedback}</p>
        )}
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((ev) => (
          <article
            key={ev.id}
            className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg-elev)] transition-all duration-300 hover:-translate-y-1 hover:border-[var(--line-strong)] hover:shadow-[var(--shadow)]"
          >
            <img
              src={ev.poster_url}
              alt={ev.title}
              className="h-48 w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
            />
            <div className="flex flex-1 flex-col p-4">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--brand)]">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {ev.event_month} {ev.event_date_label} ({ev.academic_year})
                </span>
                <span className="rounded-full bg-[var(--bg-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--ink-muted)]">
                  {ev.status}
                </span>
              </div>

              <h3 className="mt-2 flex items-center gap-1.5 font-display text-base font-semibold text-[var(--ink)]">
                {ev.is_featured && <Star className="h-3.5 w-3.5 text-amber-500" />}
                <span>{ev.title}</span>
              </h3>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                {ev.description}
              </p>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-[var(--line)] pt-3">
                <button
                  type="button"
                  onClick={() => startEdit(ev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)]"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(ev.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:border-red-300 hover:bg-red-50"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
