"use client";

import { useDashboardActions } from "./useDashboardActions";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, LayoutDashboard, Pencil, Plus, Star, Trash2, UserPlus, Users, X } from "lucide-react";
import { EventGallery, useEventGallery } from "./EventGallery";
import { ImageUploadInput } from "./ImageUploadInput";
import type { EventAdmin, EventStatus, PortalEvent } from "@/lib/types";

const EMPTY_FORM = {
  title: "",
  tag: "Workshop",
  academic_year: "2025-26",
  event_sort_date: "",
  description: "",
  poster_url: "",
  is_featured: false,
  status: "published" as EventStatus,
};

export function EventsManager({
  initialEvents,
  canCreateOrInvite = true,
}: {
  initialEvents: PortalEvent[];
  canCreateOrInvite?: boolean;
}) {
  const actions = useDashboardActions();
  const [posterBusy, setPosterBusy] = useState(false);
  const gallery = useEventGallery();
  const [events, setEvents] = useState<PortalEvent[]>(initialEvents);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [createdEventId, setCreatedEventId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1" && canCreateOrInvite) {
      setShowForm(true);
    }
  }, [canCreateOrInvite]);

  // Event-specific collaborator admins state
  const [adminsEventId, setAdminsEventId] = useState<string | null>(null);
  const [eventAdmins, setEventAdmins] = useState<EventAdmin[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteOrg, setInviteOrg] = useState("");
  const [inviting, setInviting] = useState(false);
  const [adminFeedback, setAdminFeedback] = useState<string | null>(null);

  const adminRequest = useRef<AbortController | null>(null);
  const openAdmins = async (eventId: string) => {
    adminRequest.current?.abort();
    if (adminsEventId === eventId) {
      setAdminsEventId(null);
      return;
    }
    const controller = new AbortController();
    adminRequest.current = controller;
    setEventAdmins([]);
    setAdminsEventId(eventId);
    setAdminFeedback(null);
    setLoadingAdmins(true);
    try {
      const res = await fetch(`/api/events/${eventId}/admins`, { signal: controller.signal });
      const data = (await res.json()) as { admins?: EventAdmin[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Could not load event admins.");
      if (!controller.signal.aborted) setEventAdmins(data.admins ?? []);
    } catch (err) {
      if (!controller.signal.aborted) setAdminFeedback(err instanceof Error ? err.message : "Load failed.");
    } finally {
      if (!controller.signal.aborted) setLoadingAdmins(false);
    }
  };

  const handleInviteAdmin = async (e: React.FormEvent, eventId: string) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    setAdminFeedback(null);
    try {
      const res = await fetch(`/api/events/${eventId}/admins`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          full_name: inviteName.trim(),
          organization: inviteOrg.trim(),
        }),
      });
      const data = (await res.json()) as {
        admin?: EventAdmin;
        password?: string | null;
        error?: string;
      };
      if (!res.ok || !data.admin) {
        throw new Error(data.error || "Could not invite admin.");
      }
      setEventAdmins((prev) => [...prev, data.admin!]);
      setInviteEmail("");
      setInviteName("");
      setInviteOrg("");
      setAdminFeedback(
        data.password
          ? `Invited! Temporary password: ${data.password}`
          : "Event admin invited (using their existing account)."
      );
    } catch (err) {
      setAdminFeedback(err instanceof Error ? err.message : "Invite failed.");
    } finally {
      setInviting(false);
    }
  };

  const handleRemoveAdmin = (eventId: string, adminId: string) =>
    actions.remove(adminId, "/api/events/" + eventId + "/admins?adminId=" + adminId, () => {
      setEventAdmins((prev) => prev.filter((a) => a.id !== adminId));
    });

  const resetForm = () => {
    gallery.reset();
    setEditingId(null);
    setShowForm(false);
    setForm(EMPTY_FORM);
  };

  const startEdit = (ev: PortalEvent) => {
    if (saving || posterBusy) return;
    gallery.reset(ev.gallery_urls);
    setEditingId(ev.id);
    setShowForm(true);
    setForm({
      title: ev.title,
      tag: ev.tag,
      academic_year: ev.academic_year,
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
    if (saving || posterBusy) return;
    if (!form.poster_url) {
      setFeedback("Add an event poster first.");
      return;
    }
    setSaving(true);
    setFeedback(null);

    try {
      const gallery_urls = editingId ? await gallery.upload(editingId) : undefined;
      const endpoint = editingId ? `/api/events/${editingId}` : "/api/events";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          gallery_urls,
          // An unrelated edit should preserve historical date ranges and labels.
          event_sort_date: events.find(ev => ev.id === editingId)?.event_sort_date === form.event_sort_date
            ? undefined : form.event_sort_date,
        }),
      });
      const data = (await res.json()) as { event?: PortalEvent; error?: string };
      if (!res.ok || !data.event) {
        throw new Error(data.error || "Could not save event.");
      }

      if (editingId) {
        setEvents((prev) => prev.map((x) => (x.id === editingId ? data.event! : x)));
        setFeedback("Event updated.");
        setCreatedEventId(data.event.id);
      } else {
        setEvents((prev) => [data.event!, ...prev]);
        setFeedback("Event published.");
        setCreatedEventId(data.event.id);
      }
      resetForm();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    if (!confirm("Delete this event?")) return;
    actions.remove(id, "/api/events/" + id, () => {
      setEvents((prev) => prev.filter((e) => e.id !== id));
    });
  };

  return (
    <div className="space-y-6">
      {actions.notice}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
          {events.length} event{events.length === 1 ? "" : "s"}
        </p>

        {canCreateOrInvite && !showForm && !editingId && (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm(EMPTY_FORM);
              setFeedback(null);
              setShowForm(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--line-strong)] bg-[var(--pool)] px-4 py-2.5 text-xs font-semibold text-white shadow-[3px_3px_0_var(--line-strong)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            Create an Event
          </button>
        )}
      </div>

      {((showForm && canCreateOrInvite) || editingId) && (
        <form
          id="event-form"
        onSubmit={handleSubmit}
        className="scroll-mt-32 rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6"
      >
        <fieldset disabled={saving} className="min-w-0">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
            {editingId ? "Edit Event" : "Add New Event"}
          </h2>
          <button
            type="button"
            disabled={saving || posterBusy}
            onClick={resetForm}
            className="text-xs font-semibold text-[var(--brand)] hover:underline"
          >
            {editingId ? "Cancel editing" : "Close"}
          </button>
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
              Event date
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
            onBusyChange={setPosterBusy}
            label="Event poster"
            folder="mulearn-chn/events"
            value={form.poster_url}
            onChange={(url) => setForm(prev => ({ ...prev, poster_url: url }))}
          />
        </div>

        </fieldset>
        {editingId ? <EventGallery gallery={gallery} disabled={saving} /> : (
          <p className="mt-3 text-xs text-[var(--ink-muted)]">Add event photos in Details after creating the event.</p>
        )}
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
            disabled={saving || posterBusy}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            <span>{saving ? "Saving..." : editingId ? "Save Changes" : "Publish Event"}</span>
          </button>
        </div>

        {feedback && (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-medium text-[var(--brand)]">
            <span>{feedback}</span>
            {createdEventId && (
              <Link
                href={`/dashboard/events/${createdEventId}`}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--line-strong)] bg-[var(--sun)] px-3 py-1 text-[11px] font-semibold text-[#0B2463] transition hover:brightness-105"
              >
                Open Event Dashboard
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            )}
          </div>
        )}
      </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((ev) => (
          <article
            key={ev.id}
            className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg-elev)] transition-all duration-300 hover:-translate-y-1 hover:border-[var(--line-strong)] hover:shadow-[var(--shadow)]"
          >
            <Link href={`/dashboard/events/${ev.id}`} className="block overflow-hidden">
              <img
                src={ev.poster_url}
                alt={ev.title}
                className="h-48 w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
            </Link>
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

              <Link
                href={`/dashboard/events/${ev.id}`}
                className="mt-2 flex items-center gap-1.5 font-display text-base font-semibold text-[var(--ink)] transition-colors hover:text-[var(--brand)]"
              >
                {ev.is_featured && <Star className="h-3.5 w-3.5 text-amber-500" />}
                <span>{ev.title}</span>
              </Link>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                {ev.description}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-[var(--line)] pt-3">
                <Link
                  href={`/dashboard/events/${ev.id}`}
                  className="mr-auto inline-flex items-center gap-1 rounded-lg border border-[var(--line-strong)] bg-[var(--sun)] px-2.5 py-1.5 text-xs font-semibold text-[#0B2463] transition hover:brightness-105"
                >
                  <LayoutDashboard className="h-3 w-3" />
                  Dashboard
                </Link>
                <button
                  type="button"
                  disabled={inviting}
                  onClick={() => openAdmins(ev.id)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    adminsEventId === ev.id
                      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                      : "border-[var(--line)] text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)]"
                  }`}
                >
                  <Users className="h-3 w-3" />
                  Admins
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(ev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)]"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </button>
                {canCreateOrInvite && (
                  <button
                    type="button"
                    disabled={actions.pending.has(ev.id) || (saving && editingId === ev.id)}
                    aria-busy={actions.pending.has(ev.id)}
                    onClick={() => handleDelete(ev.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:border-red-300 hover:bg-red-50"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                )}
              </div>

              {adminsEventId === ev.id && (
                <div className="mt-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-xs">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--ink)]">
                      Collaborator Admins
                    </span>
                    <button
                      type="button"
                      disabled={inviting}
                      onClick={() => { adminRequest.current?.abort(); setAdminsEventId(null); }}
                      aria-label="Close admins panel"
                      className="text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {loadingAdmins ? (
                    <p className="text-[11px] text-[var(--ink-muted)]">Loading...</p>
                  ) : eventAdmins.length === 0 ? (
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      No external event admins invited yet.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {eventAdmins.map((adm) => (
                        <div
                          key={adm.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--bg-elev)] px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[11px] font-semibold text-[var(--ink)]">
                              {adm.full_name || adm.email}
                              {adm.organization ? (
                                <span className="ml-1.5 rounded bg-[var(--brand-soft)] px-1.5 py-0.5 text-[9.5px] font-medium text-[var(--brand)]">
                                  {adm.organization}
                                </span>
                              ) : null}
                            </p>
                            {adm.full_name && (
                              <p className="truncate text-[10px] text-[var(--ink-muted)]">
                                {adm.email}
                              </p>
                            )}
                          </div>
                          {canCreateOrInvite && (
                            <button
                              type="button"
                              disabled={actions.pending.has(adm.id)}
                              aria-busy={actions.pending.has(adm.id)}
                              onClick={() => handleRemoveAdmin(ev.id, adm.id)}
                              aria-label="Remove event admin"
                              className="shrink-0 text-red-500 hover:text-red-700"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {canCreateOrInvite && (
                    <form
                      onSubmit={(e) => handleInviteAdmin(e, ev.id)}
                      className="mt-2.5 space-y-1.5 border-t border-[var(--line)] pt-2.5"
                    >
                      <input
                        type="email"
                        required
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="Collaborator email"
                        className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg-elev)] px-2.5 py-1.5 text-[11px] outline-none focus:border-[var(--brand)]"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={inviteName}
                          onChange={(e) => setInviteName(e.target.value)}
                          placeholder="Name"
                          className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg-elev)] px-2.5 py-1.5 text-[11px] outline-none focus:border-[var(--brand)]"
                        />
                        <input
                          type="text"
                          value={inviteOrg}
                          onChange={(e) => setInviteOrg(e.target.value)}
                          placeholder="Org (e.g. IEEE)"
                          className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg-elev)] px-2.5 py-1.5 text-[11px] outline-none focus:border-[var(--brand)]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={inviting || loadingAdmins}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
                      >
                        <UserPlus className="h-3 w-3" />
                        {inviting ? "Inviting..." : "Invite Event Admin"}
                      </button>
                    </form>
                  )}

                  {adminFeedback && (
                    <p className="mt-1.5 text-[10.5px] font-medium text-[var(--brand)]">
                      {adminFeedback}
                    </p>
                  )}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
