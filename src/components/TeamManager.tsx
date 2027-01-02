"use client";

import { useDashboardActions } from "./useDashboardActions";

import { useState } from "react";
import { Check, Copy, Trash2, UserPlus } from "lucide-react";
import type { PortalMember, PortalRole } from "@/lib/types";

export function TeamManager({
  initialMembers,
  currentId,
}: {
  initialMembers: PortalMember[];
  currentId: string;
}) {
  const actions = useDashboardActions();
  const [members, setMembers] = useState<PortalMember[]>(initialMembers);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<PortalRole>("documentation");
  const [error, setError] = useState<string | null>(null);
  const [createdCreds, setCreatedCreds] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setCreatedCreds(null);
    try {
      const res = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          email,
          role,
          password: password.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        member?: PortalMember;
        password?: string | null;
        error?: string;
      };
      if (!res.ok || !data.member) {
        throw new Error(data.error || "Could not add member.");
      }
      setMembers((prev) => [...prev, data.member!]);
      if (data.password) {
        setCreatedCreds({ email: data.member.email, password: data.password });
      }
      setFullName("");
      setEmail("");
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add member.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = (id: string) =>
    actions.remove(id, "/api/team?id=" + encodeURIComponent(id), () => {
      setMembers((prev) => prev.filter((m) => m.id !== id));
    });

  return (
    <div className="space-y-6">
      {actions.notice}
      <form
        onSubmit={handleAdd}
        className="rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6"
      >
        <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
          Authorize Portal Member
        </h2>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          Creates their portal login automatically. Set a password or leave blank to auto-generate a temporary password.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="text"
            required
            placeholder="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
          />
          <input
            type="email"
            required
            placeholder="member@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
          />
          <input
            type="text"
            placeholder="Password (optional)"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as PortalRole)}
            className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]"
          >
            <option value="documentation">Documentation Team</option>
            <option value="admin">Admin</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            <span>{saving ? "Adding..." : "Add Member"}</span>
          </button>
        </div>

        {createdCreds && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
            <span>
              Login created for <b>{createdCreds.email}</b> · Password:{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono font-semibold">
                {createdCreds.password}
              </code>
            </span>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(
                  `Email: ${createdCreds.email}\nPassword: ${createdCreds.password}`
                );
                setCopiedCreds(true);
                setTimeout(() => setCopiedCreds(false), 1800);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800"
            >
              {copiedCreds ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedCreds ? "Copied" : "Copy login"}
            </button>
          </div>
        )}

        {error && <p className="mt-3 text-xs font-medium text-red-600">{error}</p>}
      </form>

      {/* Mobile cards */}
      <div className="space-y-3 sm:hidden">
        {members.map((m) => (
          <div
            key={m.id}
            className="rounded-2xl border border-[var(--line)] bg-[var(--bg-elev)] p-4 shadow-[var(--shadow)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--ink)]">
                  {m.full_name}
                  {m.id === currentId && (
                    <span className="ml-2 rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-[var(--brand)]">
                      You
                    </span>
                  )}
                </p>
                <p className="mt-1 break-all text-[11px] text-[var(--ink-muted)]">
                  {m.email}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--brand)]">
                {m.role}
              </span>
            </div>
            {m.id !== currentId && (
              <button
                type="button"
                disabled={actions.pending.has(m.id)}
                aria-busy={actions.pending.has(m.id)}
                onClick={() => handleRemove(m.id)}
                className="mt-3 inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-[11px] font-semibold text-red-600 transition-colors hover:border-red-300 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--bg-elev)] shadow-[var(--shadow)] sm:block">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b border-[var(--line)] bg-[var(--bg-soft)] text-xs uppercase tracking-wider text-[var(--ink-muted)]">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {members.map((m) => (
              <tr key={m.id} className="transition-colors hover:bg-[var(--bg-soft)]/60">
                <td className="px-4 py-3 font-medium text-[var(--ink)]">
                  {m.full_name}
                  {m.id === currentId && (
                    <span className="ml-2 rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-[var(--brand)]">
                      You
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-[var(--ink-muted)]">{m.email}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[var(--brand)]">
                    {m.role}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {m.id !== currentId && (
                    <button
                      type="button"
                      disabled={actions.pending.has(m.id)}
                      aria-busy={actions.pending.has(m.id)}
                      onClick={() => handleRemove(m.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
