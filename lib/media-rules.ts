/**
 * What may be uploaded to the media library, with the reason and the fix in plain
 * Hungarian. Used in the admin (checked as soon as a file is chosen) and on the server.
 */

/** Supabase Storage (free plan) refuses larger objects. */
export const MAX_MEDIA_MB = 50;

const VIDEO_TYPES = ["video/mp4", "video/webm"];
const OTHER_TYPES = ["application/pdf"];

export interface MediaProblem {
  title: string;
  /** What to do, step by step. */
  steps: string[];
}

const EXPORT_STEPS = [
  "Macen: nyisd meg a videót a QuickTime Playerben → Fájl → Exportálás → 720p. Ez kisebb, minden böngészőben lejátszható .mp4 fájlt készít.",
  "Windowson: a HandBrake ingyenes programmal – Preset: „Fast 720p30”, Format: MP4 – majd Start.",
  "Utána töltsd fel az új fájlt.",
];

/** Checks the type and size (everything except the video codec, which needs the file's bytes). */
export function checkMediaBasics(f: { name: string; type: string; size: number }): MediaProblem | null {
  const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
  const type = f.type.toLowerCase();
  const isVideo = type.startsWith("video/") || ["mp4", "webm", "mov", "avi", "mkv", "m4v", "3gp", "wmv"].includes(ext);
  if (isVideo && !VIDEO_TYPES.includes(type) && !["mp4", "webm"].includes(ext))
    return {
      title: `A(z) .${ext || "?"} videó nem tölthető fel – csak .mp4 (vagy .webm) formátum működik minden böngészőben.`,
      steps: ["Alakítsd át .mp4-re:", ...EXPORT_STEPS],
    };
  if (!isVideo && !OTHER_TYPES.includes(type) && !type.startsWith("image/"))
    return {
      title: `Ez a fájltípus (${ext ? `.${ext}` : type || "ismeretlen"}) nem tölthető fel.`,
      steps: ["Videó: .mp4. Dokumentum: PDF (Wordből: Fájl → Mentés másként / Exportálás → PDF). Kép: .jpg vagy .png."],
    };
  const mb = f.size / (1024 * 1024);
  if (mb > MAX_MEDIA_MB)
    return {
      title: `A fájl ${mb.toFixed(0)} MB – legfeljebb ${MAX_MEDIA_MB} MB lehet.`,
      steps: isVideo
        ? ["Készíts kisebb változatot 720p felbontásban (a táblára írt matekhoz bőven elég):", ...EXPORT_STEPS, "Ha még így is nagy, vágd két részre a videót."]
        : ["Mentsd el kisebb méretben (pl. PDF-nél „Méret csökkentése” / „Reduce File Size”), majd töltsd fel újra."],
    };
  return null;
}

/** The video codec from the file's bytes: HEVC (H.265, the iPhone default) does not play in every browser. */
export function checkVideoCodec(bytes: Uint8Array): MediaProblem | null {
  const has = (tag: string) => {
    const t = [...tag].map((c) => c.charCodeAt(0));
    outer: for (let i = 0; i <= bytes.length - 4; i++) {
      for (let k = 0; k < 4; k++) if (bytes[i + k] !== t[k]) continue outer;
      return true;
    }
    return false;
  };
  if ((has("hvc1") || has("hev1")) && !has("avc1"))
    return {
      title: "Ez a videó HEVC (H.265) kódolású – az iPhone alapbeállítása. Safariban lejátszható, de Chrome-ban és Firefoxban sok gépen fekete marad.",
      steps: [
        "Új felvételhez: iPhone → Beállítások → Kamera → Formátumok → „Leginkább kompatibilis”.",
        "A meglévő videót alakítsd át H.264-re:",
        ...EXPORT_STEPS,
      ],
    };
  return null;
}
