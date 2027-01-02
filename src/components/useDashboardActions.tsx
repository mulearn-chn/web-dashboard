"use client";

import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { RsvpForm } from "@/lib/types";

// Lock only the affected row. A ref also catches clicks before React renders.
export function useDashboardActions() {
  const locks = useRef(new Set<string>());
  const [pending, setPending] = useState(new Set<string>());
  const [error, setError] = useState("");

  async function run(key: string, action: () => Promise<void>, failure: string) {
    if (locks.current.has(key)) return;
    locks.current.add(key);
    setPending(new Set(locks.current));
    setError("");
    try {
      await action();
    } catch {
      setError(failure);
    } finally {
      locks.current.delete(key);
      setPending(new Set(locks.current));
    }
  }

  function remove(id: string, url: string, onSuccess: () => void) {
    return run(id, async () => {
      const res = await fetch(url, { method: "DELETE" });
      if (!res.ok) throw new Error();
      onSuccess();
    }, "Could not confirm removal. Refresh to check before retrying.");
  }

  function toggleForm(form: RsvpForm, setForms: Dispatch<SetStateAction<RsvpForm[]>>) {
    return run(form.id, async () => {
      const res = await fetch("/api/forms/" + form.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_open: !form.is_open }),
      });
      if (!res.ok) throw new Error();
      const { form: updated } = await res.json();
      if (updated?.id !== form.id || typeof updated.is_open !== "boolean") throw new Error();
      setForms((prev) => prev.map((item) => item.id === form.id
        ? { ...item, is_open: updated.is_open } : item));
    }, "Could not confirm registration status. Refresh to check before retrying.");
  }

  const notice = error && (
    <div role="alert" className="fixed inset-x-4 bottom-5 z-[100] mx-auto flex max-w-md items-center gap-3 rounded-xl border border-red-400 bg-[var(--bg-elev)] p-4 text-sm text-[var(--ink)] shadow-lg">
      {error}
      <button type="button" className="font-semibold underline" onClick={() => setError("")}>Dismiss</button>
    </div>
  );

  return { pending, notice, run, remove, toggleForm };
}
