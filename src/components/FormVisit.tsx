"use client";

import { useEffect } from "react";

export function FormVisit({ slug, eventId }: { slug: string; eventId: string }) {
  useEffect(() => {
    if (navigator.doNotTrack === "1" || ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl)) return;
    function record() {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", record);
      try {
        const key = "chn:visit:" + eventId;
        const session = sessionStorage.getItem(key) ?? crypto.randomUUID();
        sessionStorage.setItem(key, session);
        void fetch("/api/public/forms/" + encodeURIComponent(slug) + "/visit", {
          method: "POST", credentials: "omit", referrerPolicy: "no-referrer",
          headers: { "x-visit-session": session }, keepalive: true,
        }).catch(() => {});
      } catch {
        // Storage or analytics failures must never interrupt registration.
      }
    }
    document.addEventListener("visibilitychange", record);
    record();
    return () => document.removeEventListener("visibilitychange", record);
  }, [eventId, slug]);
  return null;
}
