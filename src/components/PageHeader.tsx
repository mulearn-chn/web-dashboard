import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: ReactNode;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="portal-rise mb-8 flex flex-col justify-between gap-6 border-b-2 border-[var(--line)] pb-6 sm:mb-10 lg:flex-row lg:items-end">
      <div className="max-w-3xl">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border-2 border-[var(--line-strong)] bg-[var(--sun)] px-3 py-1 shadow-[2px_2px_0_var(--line-strong)]">
          <span className="h-2 w-2 rounded-full bg-[#0B2463]" aria-hidden="true" />
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#0B2463]">
            {eyebrow}
          </p>
        </div>
        <h1 className="font-display text-[clamp(36px,5vw,56px)] font-black uppercase leading-[0.94] tracking-[-0.01em] text-[var(--ink)]">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-[14px] leading-[1.7] text-[var(--ink-muted)] sm:text-[15px]">
          {description}
        </p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
