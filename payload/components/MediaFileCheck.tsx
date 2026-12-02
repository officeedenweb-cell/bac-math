"use client";
import { useField } from "@payloadcms/ui";
import { useEffect, useRef, useState } from "react";
import { checkMediaBasics, checkVideoCodec, MAX_MEDIA_MB, MP4_LIKE, type MediaProblem } from "../../lib/media-rules";

/**
 * Sits in every media upload form (also in the drawers on the Videók page): as soon as a
 * file is chosen it checks the type, the size and – for videos – the codec. A file that
 * would not work is removed again, and what to do is shown in plain Hungarian.
 */
export function MediaFileCheck() {
  const { value, setValue } = useField<File | null>({ path: "file" });
  const [problem, setProblem] = useState<MediaProblem | null>(null);
  const [checking, setChecking] = useState(false);
  // setValue is not stable across renders: keep it in a ref, and check each chosen File only once.
  const setValueRef = useRef(setValue);
  const checked = useRef<File | null>(null);
  useEffect(() => {
    setValueRef.current = setValue;
  }, [setValue]);

  useEffect(() => {
    if (!(value instanceof File) || checked.current === value) return;
    checked.current = value;
    const setValue = setValueRef.current;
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
      if (!value.type.startsWith("video/") && !/\.(mp4|webm|mov|m4v)$/i.test(value.name)) return;
      setChecking(true);
      try {
        const codec = checkVideoCodec(new Uint8Array(await value.arrayBuffer()));
        if (codec) reject(codec);
        // An H.264 .mov / .m4v (e.g. QuickTime's 720p export) is an MP4 inside: renamed, it plays everywhere.
        else if (!cancelled && MP4_LIKE.test(value.name)) {
          const renamed = new File([value], value.name.replace(MP4_LIKE, ".mp4"), { type: "video/mp4", lastModified: value.lastModified });
          checked.current = renamed;
          setValue(renamed);
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [value]);

  return (
    <div className="bm-file-check">
      {checking && <p className="bm-muted">A videó ellenőrzése…</p>}
      {problem ? (
        <div className="bm-file-check__error" role="alert">
          <p>
            <strong>Ez a fájl nem tölthető fel.</strong> {problem.title}
          </p>
          {problem.lead && <p className="bm-file-check__lead">{problem.lead}</p>}
          {problem.options && (
            <ul>
              {problem.options.map((o, i) => (
                <li key={i}>{o}</li>
              ))}
            </ul>
          )}
          {problem.after && <p>{problem.after}</p>}
        </div>
      ) : (
        <p className="bm-muted">
          Videó: .mp4, H.264 kódolás („Leginkább kompatibilis”), legfeljebb {MAX_MEDIA_MB} MB – 720p felbontás bőven elég. Dokumentum: PDF.
        </p>
      )}
    </div>
  );
}
