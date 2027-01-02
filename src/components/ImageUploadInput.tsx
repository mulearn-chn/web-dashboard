"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, RefreshCw, Trash2 } from "lucide-react";

export function ImageUploadInput({
  label,
  folder,
  value,
  onChange,
  onBusyChange,
  required = false,
  hint = "JPG, PNG, WebP or AVIF · up to 10 MB",
}: {
  label: string;
  folder: string;
  value: string;
  onChange: (url: string) => void;
  onBusyChange?: (busy: boolean) => void;
  required?: boolean;
  hint?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Images must be 10 MB or smaller.");
      return;
    }

    setUploading(true);
    onBusyChange?.(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", folder);

      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || "That image could not be uploaded.");
      }
      onChange(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That image could not be uploaded.");
    } finally {
      setUploading(false);
      onBusyChange?.(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
          {label}
          {required && <span className="text-[var(--brand)]"> *</span>}
        </label>
        {value && (
          <span className="text-[10px] font-medium text-[var(--ink-muted)]">
            Image added
          </span>
        )}
      </div>

      {value ? (
        <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg)]">
          <div className="relative aspect-[16/7] w-full bg-[var(--bg-soft)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt="Uploaded preview"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Ready to publish
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)] disabled:opacity-60"
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Replace
              </button>
              <button
                type="button"
                onClick={() => onChange("")}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink-muted)] transition-colors hover:border-red-200 hover:text-red-600 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files?.[0];
            if (file) void upload(file);
          }}
          disabled={uploading}
          className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-5 py-8 text-center transition-all duration-300 ${
            dragging
              ? "border-[var(--brand)] bg-[var(--brand-soft)]"
              : "border-[var(--line-strong)] bg-[var(--bg)] hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]/40"
          } disabled:cursor-wait disabled:opacity-70`}
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
            {uploading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <ImagePlus className="h-5 w-5" />
            )}
          </span>
          <span className="text-[12.5px] font-semibold text-[var(--ink)]">
            {uploading ? "Uploading image…" : "Click to upload or drop an image"}
          </span>
          <span className="text-[11px] text-[var(--ink-muted)]">{hint}</span>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
        disabled={uploading}
        className="hidden"
      />

      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
      {required && !value && (
        <p className="text-[11px] text-[var(--ink-muted)]">
          This image is required before saving.
        </p>
      )}
    </div>
  );
}
