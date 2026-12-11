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
    <div className="portal-rise mb-8 flex flex-col justify-between gap-6 sm:mb-10 lg:flex-row lg:items-end">
      <div className="max-w-3xl">
        <div className="mb-4 flex items-center gap-3">
          <span className="h-px w-8 bg-[var(--brand)]" aria-hidden="true" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[var(--brand)]">
            {eyebrow}
          </p>
        </div>
        <h1 className="font-display text-[clamp(28px,4.2vw,44px)] font-semibold leading-[1.04] tracking-[-0.03em] text-[var(--ink)]">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-[14px] leading-[1.8] text-[var(--ink-muted)] sm:text-[15px]">
          {description}
        </p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
