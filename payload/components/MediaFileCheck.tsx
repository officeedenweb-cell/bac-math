"use client";
import { useField } from "@payloadcms/ui";
import { useEffect, useRef, useState } from "react";
import { checkMediaBasics, checkVideoCodec, MAX_MEDIA_MB, MP4_LIKE, type MediaProblem } from "../../lib/media-rules";
import { canConvertInBrowser, ConvertError, convertForWeb } from "../../lib/video-convert";
import { VideoUploadGuide } from "./VideoUploadGuide";

/**
 * Sits in every media upload form (also in the drawers on the Videók page): as soon as a
 * file is chosen it checks the type, the size and – for videos – the codec. A video that
 * would not play everywhere (H.265, too big, .mov …) is converted right here in the
 * browser (H.264, 720p); if the browser cannot do that, the file is removed again and
 * what to do is shown in plain Hungarian.
 */
export function MediaFileCheck() {
  const { value, setValue } = useField<File | null>({ path: "file" });
  const [problem, setProblem] = useState<MediaProblem | null>(null);
  const [checking, setChecking] = useState(false);
  /** 0–1 while converting, null otherwise. */
  const [converting, setConverting] = useState<number | null>(null);
  const [converted, setConverted] = useState<string | null>(null);
  // setValue is not stable across renders: keep it in a ref, and check each chosen File only once.
  const setValueRef = useRef(setValue);
  const checked = useRef<File | null>(null);
  // The current job: a newly chosen file (or leaving the form) makes older checks / conversions stale.
  // (Not the effect's cleanup: clearing the field during a conversion re-runs the effect too.)
  const job = useRef(0);
  useEffect(() => {
    setValueRef.current = setValue;
  }, [setValue]);
  useEffect(
    () => () => {
      job.current++;
    },
    [],
  );

  useEffect(() => {
    if (!(value instanceof File) || checked.current === value) return;
    checked.current = value;
    const setValue = setValueRef.current;
    const mine = ++job.current;
    const stale = () => job.current !== mine;
    // Runs after the render (state is only set from the async callback).
    const run = async () => {
      await Promise.resolve();
      if (stale()) return;
      const reject = (p: MediaProblem) => {
        if (stale()) return;
        setProblem(p);
        setValue(null);
      };
      setConverted(null);
      const basic = checkMediaBasics({ name: value.name, type: value.type, size: value.size });
      const isVideo = value.type.startsWith("video/") || /\.(mp4|webm|mov|m4v|avi|mkv|3gp|wmv)$/i.test(value.name);
      if (!isVideo) {
        if (basic) reject(basic);
        else setProblem(null);
        return;
      }
      setProblem(null);
      setChecking(true);
      let codec: MediaProblem | null = null;
      try {
        // Only the start and the end hold the codec info (moov box); big files are not read whole.
        const part = 8 * 1024 * 1024;
        const bytes =
          value.size <= 2 * part
            ? new Uint8Array(await value.arrayBuffer())
            : new Uint8Array(await new Blob([value.slice(0, part), value.slice(-part)]).arrayBuffer());
        codec = checkVideoCodec(bytes);
      } finally {
        if (!stale()) setChecking(false);
      }
      if (stale()) return;
      const problem = basic ?? codec;

      if (problem) {
        // Convert it here, so the teacher does not have to: H.264, 720p, within the size limit.
        if (!canConvertInBrowser()) return reject(problem);
        setValue(null);
        setConverting(0);
        try {
          const out = await convertForWeb(value, (f) => !stale() && setConverting(f));
          if (stale()) return;
          checked.current = out;
          setValue(out);
          setConverted(`H.264, 720p · ${(value.size / 1048576).toFixed(0)} MB → ${(out.size / 1048576).toFixed(0)} MB`);
        } catch (err) {
          if (stale()) return;
          // Too long even at low quality: say exactly that; otherwise the manual options.
          if (err instanceof ConvertError && !err.unsupported && /perces/.test(err.message)) reject({ title: err.message });
          else reject(problem);
        } finally {
          if (!stale()) setConverting(null);
        }
        return;
      }

      // An H.264 .mov / .m4v (e.g. QuickTime's 720p export) is an MP4 inside: renamed, it plays everywhere.
      if (MP4_LIKE.test(value.name)) {
        const renamed = new File([value], value.name.replace(MP4_LIKE, ".mp4"), { type: "video/mp4", lastModified: value.lastModified });
        checked.current = renamed;
        setValue(renamed);
      }
    };
    void run();
  }, [value]);

  return (
    <div className="bm-file-check">
      {checking && <p className="bm-muted">A videó ellenőrzése…</p>}
      {converting !== null && (
        <div className="bm-convert" role="status" aria-live="polite">
          <p>
            <strong>A videót átalakítjuk, hogy minden böngészőben lejátszható legyen… {Math.round(converting * 100)}%</strong>
          </p>
          <div className="bm-convert__bar">
            <div style={{ width: `${Math.round(converting * 100)}%` }} />
          </div>
          <p className="bm-muted">Ez a gépeden történik, a videó nem kerül máshova. Ne zárd be az oldalt; ha kész, írd be a Megnevezést, és mentsd el.</p>
        </div>
      )}
      {converted && converting === null && !problem && (
        <p className="bm-convert bm-convert--done">✓ Átalakítva, most már mentheted. ({converted})</p>
      )}
      {problem ? (
        <div className="bm-file-check__error" role="alert">
          <p>
            <strong>Ez a fájl nem tölthető fel.</strong> {problem.title}
          </p>
          {problem.lead && <p className="bm-file-check__lead">{problem.lead}</p>}
          {problem.options && (
            <ul>
              {problem.options.map((o, i) => (
                <li key={i}>
                  <Linkified text={o} />
                </li>
              ))}
            </ul>
          )}
          {problem.after && <p>{problem.after}</p>}
        </div>
      ) : converting !== null || converted ? null : (
        <>
          <VideoUploadGuide open />
          <p className="bm-muted">Dokumentum (pl. képletgyűjtemény): PDF, legfeljebb {MAX_MEDIA_MB} MB.</p>
        </>
      )}
    </div>
  );
}

/** An option of the error message, with its web address as a clickable link. */
function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https:\/\/\S+)/);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("https://") ? (
          <a key={i} href={p} target="_blank" rel="noreferrer">
            {p.replace("https://", "")} ↗
          </a>
        ) : (
          p
        ),
      )}
    </>
  );
}
