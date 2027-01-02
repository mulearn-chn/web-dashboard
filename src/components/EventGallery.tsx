"use client";

import { useRef, useState, useEffect } from "react";
import { ArrowLeft, ArrowRight, Images, Trash2, Loader2 } from "lucide-react";
import { GALLERY_LIMIT } from "@/lib/gallery";

type Photo = {
  key: string;
  url?: string;
  file?: File;
  state?: "uploading" | "failed";
};

const savedPhotos = (urls: string[]): Photo[] => urls.map(url => ({ key: url, url }));
const types = ["image/jpeg", "image/png", "image/webp", "image/avif"];

// Resize before sending multipart data through the hosting platform.
// Re-encoding also strips camera location metadata.
async function preparePhoto(file: File) {
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  try {
    const scale = Math.min(1, 2048 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image processing is unavailable.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
  } finally {
    image.close();
  }
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.88));
  if (!blob || blob.size > 4 * 1024 * 1024) throw new Error("Try a smaller image.");
  return blob;
}

export function useEventGallery(initial: string[] = []) {
  const [photos, setPhotos] = useState(() => savedPhotos(initial));
  const [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);
  const [progress, setProgress] = useState("");
  const uploading = useRef(false);

  function reset(urls: string[] = []) {
    setPhotos(savedPhotos(urls));
    setMessage("");
    setDirty(false);
  }

  function change(next: Photo[]) {
    setDirty(true);
    setMessage("");
    setPhotos(next);
  }

  function add(files: FileList) {
    const next = [...photos];
    const errors = new Set<string>();
    for (const file of Array.from(files)) {
      const key = [file.name, file.size, file.lastModified].join(":");
      if (next.length >= GALLERY_LIMIT) { errors.add("Gallery limit reached."); break; }
      if (next.some(p => p.key === key)) { errors.add("Skipped duplicate photos."); continue; }
      if (!types.includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) {
        errors.add("Skipped empty, unsupported or oversized files.");
        continue;
      }
      next.push({ key, file });
    }
    if (next.length !== photos.length) change(next);
    setMessage(Array.from(errors).join(" "));
  }

  async function upload(eventId: string) {
    if (!dirty) return undefined;
    if (uploading.current) throw new Error("Gallery upload in progress.");
    uploading.current = true;
    setMessage("");
    // One large camera image at a time bounds memory on mobile. Keep each
    // successful URL so a failed upload or PATCH can be retried independently.
    const next = [...photos];
    try {
      for (const [index, photo] of next.entries()) {
        if (photo.url || !photo.file) continue;
        const update = (patch: Partial<Photo>) => {
          next[index] = { ...photo, ...patch };
          setPhotos([...next]);
        };
        setProgress("Uploading photo " + (index + 1) + " of " + next.length);
        update({ state: "uploading" });
        try {
          const blob = await preparePhoto(photo.file);
          const body = new FormData();
          body.append("file", blob, blob.type === "image/webp" ? "photo.webp" : "photo.png");
          body.append("galleryEventId", eventId);
          const response = await fetch("/api/upload", { method: "POST", body, signal: AbortSignal.timeout(60000) });
          if (!response.ok) throw new Error();
          const result = await response.json();
          if (!result.url) throw new Error();
          update({ url: result.url, state: undefined, file: undefined });
        } catch {
          update({ state: "failed" });
          throw new Error("Photo " + (index + 1) + " failed. Save again to retry or remove that photo.");
        }
      }
      return next.map(photo => photo.url!);
    } finally {
      uploading.current = false;
      setProgress("");
    }
  }

  return { photos, message, dirty, progress, reset, change, add, upload };
}

function Thumbnail({ photo, index }: { photo: Photo; index: number }) {
  const [local, setLocal] = useState("");
  useEffect(() => {
    if (!photo.file) return;
    const url = URL.createObjectURL(photo.file);
    setLocal(url);
    return () => URL.revokeObjectURL(url);
  }, [photo.file]);
  const remote = photo.url?.replace("/image/upload/", "/image/upload/c_fit,w_480,h_480,f_auto,q_auto/");
  const [fallback, setFallback] = useState(false);
  const src = (fallback ? photo.url : remote) || local;
  // Local blob previews and Cloudinary thumbnails are already sized for display.
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img loading="lazy" src={src} alt={"Gallery photo " + (index + 1)} onError={() => setFallback(true)}
      className="h-full w-full object-contain" />
  ) : null;
}

const icon = "grid h-10 w-10 place-items-center rounded-lg hover:bg-[var(--bg-soft)] disabled:opacity-25";

export function EventGallery({ gallery, disabled }: {
  gallery: ReturnType<typeof useEventGallery>;
  disabled: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const { photos, add, change } = gallery;
  function move(index: number, offset: number) {
    const next = [...photos];
    const [photo] = next.splice(index, 1);
    next.splice(index + offset, 0, photo);
    change(next);
  }
  return (
    <fieldset disabled={disabled} className="mt-6 min-w-0 space-y-3 text-[var(--ink)]">
      <legend className="flex w-full items-center justify-between gap-3 text-xs font-semibold uppercase tracking-wider">
        Event gallery
        <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 font-mono text-[var(--brand)]">{photos.length} / {GALLERY_LIMIT}</span>
      </legend>
      <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
        Add photos you have permission to share. Saved photos have public image links.
        Published and archived events also expose them through the public gallery API.
      </p>
      {photos.length > 0 && <ol className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,136px),1fr))] gap-3">
        {photos.map((photo, i) => (
          <li key={photo.key} className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg)]">
            <div className="relative aspect-[4/3] bg-[var(--bg-soft)]">
              <Thumbnail photo={photo} index={i} />
              <span className="absolute left-2 top-2 rounded-lg bg-[#0B2463] px-2 py-1 font-mono text-[10px] text-white">
                {i + 1}{photo.state === "failed" ? " · Retry" : photo.state ? " · Uploading" : photo.file ? " · New" : ""}
              </span>
            </div>
            <div className="flex justify-around p-1">
              <button type="button" className={icon} aria-label={"Move photo " + (i+1) + " earlier"} disabled={!i} onClick={() => move(i,-1)}><ArrowLeft size={16} /></button>
              <button type="button" className={icon} aria-label={"Move photo " + (i+1) + " later"} disabled={i === photos.length-1} onClick={() => move(i,1)}><ArrowRight size={16} /></button>
              <button type="button" className={icon + " text-red-500"} aria-label={"Remove photo " + (i+1)} onClick={() => change(photos.filter(p => p !== photo))}><Trash2 size={16} /></button>
            </div>
          </li>
        ))}
      </ol>}
      <input hidden type="file" multiple ref={input} aria-label="Choose gallery photos" accept={types.join(",")}
        onChange={e => { if (e.target.files) add(e.target.files); e.target.value = ""; }} />
      <button type="button" onClick={() => input.current?.click()} disabled={photos.length >= GALLERY_LIMIT}
        onDragOver={e => { e.preventDefault(); if (!disabled) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); if (!disabled) add(e.dataTransfer.files); }}
        className={"flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-[var(--line-strong)] p-5 text-sm font-semibold transition-colors hover:bg-[var(--brand-soft)] disabled:opacity-60 " + (dragging ? "bg-[var(--brand-soft)]" : "bg-[var(--bg)]")}>
        {gallery.progress ? <Loader2 className="animate-spin" /> : <Images className="text-[var(--brand)]" />}
        {gallery.progress || "Choose photos or drop them here"}
        <span className="text-xs font-normal text-[var(--ink-muted)]">JPG, PNG, WebP or AVIF · 10 MB each</span>
      </button>
      <p role="status" className="text-xs text-[var(--ink-muted)]">
        {gallery.message} {gallery.progress || (gallery.dirty && "Unsaved changes. Save to apply this gallery order.")}
      </p>
    </fieldset>
  );
}
