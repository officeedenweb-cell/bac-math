"use client";
import { useDocumentDrawer, useListDrawer } from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** What the video belongs to: one test item, or a topic (its explainer video). */
export type VideoTarget = { testId: number; part: number; rowId: string } | { topicId: number };

export interface VideoRowProps {
  target: VideoTarget;
  /** Element id, so other pages can link here (#feladat-… / #temakor-…). */
  anchor: string;
  /** "1. próbatétel · I. rész · 3. feladat" or "1.3 Exponenciális egyenletek" – also the suggested name of a new video. */
  name: string;
  /** Opens the item in the test editor / the topic. */
  href: string;
  excerpt: string;
  topic: string;
  /** Used by the page's topic filter. */
  topicId: number;
  video: { id: number; filename: string; url: string } | null;
}

async function attach(p: VideoTarget, mediaId: number | null) {
  const res = await fetch("/api/admin-tools/attach-video", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...p, mediaId }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Nem sikerült menteni.");
}

/** One row on the "Videók" page (a topic or a test item): upload a new video, pick an uploaded one, or remove it. */
export function VideoRow(props: VideoRowProps) {
  const { target, anchor, name, href, excerpt, topic, video } = props;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [UploadDrawer, , upload] = useDocumentDrawer({ collectionSlug: "media" });
  const [PickDrawer, , pick] = useListDrawer({ collectionSlugs: ["media"] });

  async function set(mediaId: number | null) {
    setBusy(true);
    setError(null);
    try {
      await attach(target, mediaId);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Hiba történt.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={`bm-video-row ${video ? "has-video" : ""}`} id={anchor}>
      <div className="bm-video-row__main">
        <div className="bm-video-row__name">
          <span className={`bm-dot ${video ? "is-ok" : "is-missing"}`} aria-hidden />
          <a href={href} className="bm-video-row__link" title="A feladat megnyitása a próbatételben">
            <strong>{name}</strong>
          </a>
          {topic && <span className="bm-video-row__topic">{topic}</span>}
        </div>
        {excerpt && <p className="bm-video-row__excerpt">{excerpt}</p>}
        {video ? (
          <p className="bm-video-row__file">
            ▶{" "}
            <a href={video.url} target="_blank" rel="noreferrer">
              {video.filename}
            </a>
          </p>
        ) : (
          <p className="bm-video-row__file bm-muted">Még nincs videó</p>
        )}
        {error && <p className="bm-video-row__error">{error}</p>}
      </div>
      <div className="bm-video-row__actions">
        <button type="button" className="btn btn--style-primary btn--size-small" disabled={busy} onClick={upload.openDrawer}>
          {video ? "Csere: új feltöltése" : "Videó feltöltése"}
        </button>
        <button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy} onClick={pick.openDrawer}>
          Meglévőből választ
        </button>
        {video && (
          <button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy} onClick={() => set(null)}>
            Levétel
          </button>
        )}
      </div>
      <UploadDrawer initialData={{ title: name }} onSave={({ doc }) => set(Number(doc.id)).then(upload.closeDrawer)} />
      <PickDrawer
        onSelect={({ doc }) => {
          pick.closeDrawer();
          void set(Number(doc.id));
        }}
      />
    </li>
  );
}
