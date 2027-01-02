export default function DashboardLoading() {
  return (
    <main role="status" className="mx-auto max-w-6xl space-y-6 px-6 py-12">
      <p className="text-sm font-semibold text-[var(--ink-muted)]">Loading dashboard…</p>
      <div aria-hidden="true" className="grid gap-4 motion-safe:animate-pulse sm:grid-cols-2">
        {[0, 1, 2, 3].map((key) => (
          <div key={key} className="h-40 rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)]" />
        ))}
      </div>
    </main>
  );
}
