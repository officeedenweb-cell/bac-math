"use client";
import { useField } from "@payloadcms/ui";
import { useEffect, useState } from "react";
import { checkMediaBasics, checkVideoCodec, MAX_MEDIA_MB, type MediaProblem } from "../../lib/media-rules";

/**
 * Sits in every media upload form (also in the drawers on the Videók page): as soon as a
 * file is chosen it checks the type, the size and – for videos – the codec. A file that
 * would not work is removed again, and what to do is shown in plain Hungarian.
 */
export function MediaFileCheck() {
  const { value, setValue } = useField<File | null>({ path: "file" });
  const [problem, setProblem] = useState<MediaProblem | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!(value instanceof File)) return;
    let cancelled = false;
    // Runs after the render (state is only set from the async callback).
    const run = async () => {
      await Promise.resolve();
      if (cancelled) return;
      const reject = (p: MediaProblem) => {
        if (cancelled) return;
        setProblem(p);
        setValue(null);
      };
      const basic = checkMediaBasics({ name: value.name, type: value.type, size: value.size });
      if (basic) return reject(basic);
      setProblem(null);
      if (!value.type.startsWith("video/") && !/\.(mp4|webm)$/i.test(value.name)) return;
      setChecking(true);
      try {
        const codec = checkVideoCodec(new Uint8Array(await value.arrayBuffer()));
        if (codec) reject(codec);
      } finally {
        if (!cancelled) setChecking(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [value, setValue]);

  return (
    <div className="bm-file-check">
      {checking && <p className="bm-muted">A videó ellenőrzése…</p>}
      {problem ? (
        <div className="bm-file-check__error" role="alert">
          <strong>Ez a fájl nem tölthető fel.</strong> {problem.title}
          <ol>
            {problem.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="bm-muted">
          Videó: .mp4, H.264 kódolás („Leginkább kompatibilis”), legfeljebb {MAX_MEDIA_MB} MB – 720p felbontás bőven elég. Dokumentum: PDF.
        </p>
      )}
    </div>
  );
}
