/**
 * What may be uploaded to the media library, with the reason and the fix in plain
 * Hungarian. Used in the admin (checked as soon as a file is chosen) and on the server.
 */

/** Supabase Storage (free plan) refuses larger objects. */
export const MAX_MEDIA_MB = 50;

const VIDEO_TYPES = ["video/mp4", "video/webm"];
const OTHER_TYPES = ["application/pdf"];
/** Same container as .mp4: an H.264 .mov / .m4v is renamed to .mp4 before upload and plays everywhere. */
export const MP4_LIKE = /\.(mov|m4v)$/i;

export interface MediaProblem {
  /** What is wrong. */
  title: string;
  /** What to do: a lead sentence, the options (Mac / Windows …), and what comes after. */
  lead?: string;
  options?: string[];
  after?: string;
}

/** Free online converter (any video → MP4), for any computer. */
export const CONVERTER_URL = "https://cloudconvert.com/mp4-converter";

const CONVERT_OPTIONS = [
  `Online, bármilyen gépen: ${CONVERTER_URL} → Select File → a csavarkulcs ikonnál Video Codec = x264 (ez fontos, különben H.265 marad!) és Resolution = 1280x720 → Convert → Download.`,
  "Macen: nyisd meg a videót a QuickTime Playerben → Fájl → Exportálás → 720p.",
  "Windowson: bármilyen videószerkesztővel vagy -konvertálóval, MP4 formátumban, 720p felbontásban (pl. a Windows beépített Clipchamp programjában: Exportálás → 720p).",
];
const AFTER = "Utána töltsd fel az új fájlt.";

/** Checks the type and size (everything except the video codec, which needs the file's bytes). */
export function checkMediaBasics(f: { name: string; type: string; size: number }): MediaProblem | null {
  const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
  const type = f.type.toLowerCase();
  const isVideo = type.startsWith("video/") || ["mp4", "webm", "mov", "m4v", "avi", "mkv", "3gp", "wmv"].includes(ext);
  if (isVideo && !VIDEO_TYPES.includes(type) && !["mp4", "webm", "mov", "m4v"].includes(ext))
    return {
      title: `A .${ext || "?"} formátumú videó nem tölthető fel – csak .mp4 működik minden böngészőben.`,
      lead: "Mentsd el a videót .mp4 formátumban, 720p felbontásban:",
      options: CONVERT_OPTIONS,
      after: AFTER,
    };
  if (!isVideo && !OTHER_TYPES.includes(type) && !type.startsWith("image/"))
    return {
      title: `Ez a fájltípus (${ext ? `.${ext}` : type || "ismeretlen"}) nem tölthető fel.`,
      lead: "Ezek tölthetők fel:",
      options: ["Videó: .mp4", "Dokumentum: PDF – Wordből: Fájl → Mentés másként → PDF", "Kép: .jpg vagy .png"],
    };
  const mb = f.size / (1024 * 1024);
  if (mb > MAX_MEDIA_MB)
    return isVideo
      ? {
          title: `A videó ${mb.toFixed(0)} MB – legfeljebb ${MAX_MEDIA_MB} MB lehet.`,
          lead: "Készíts kisebb változatot 720p felbontásban (a táblára írt matekhoz bőven elég):",
          options: CONVERT_OPTIONS,
          after: `${AFTER} Ha még így is ${MAX_MEDIA_MB} MB fölött van, vágd két részre a videót.`,
        }
      : {
          title: `A fájl ${mb.toFixed(0)} MB – legfeljebb ${MAX_MEDIA_MB} MB lehet.`,
          lead: "Mentsd el kisebb méretben:",
          options: [
            "Wordből: Fájl → Mentés másként → PDF, és válaszd a „Minimális méret” beállítást.",
            "Macen egy meglévő PDF-et: nyisd meg az Előnézetben → Fájl → Exportálás → Kvarcszűrő: „Reduce File Size”.",
          ],
          after: AFTER,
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
      title: "Ez a videó HEVC (H.265) kódolású – az iPad és az iPhone alapbeállítása (a képernyőfelvétel is ilyen). Safariban lejátszható, de Firefoxban és sok Windowsos gépen fekete marad.",
      lead: "Alakítsd át 720p felbontásra – ez minden böngészőben lejátszható formátumot készít:",
      options: CONVERT_OPTIONS,
      after: `${AFTER} Hogy a következő felvételeket ne kelljen átalakítani, állítsd át egyszer az iPadet / iPhone-t: Beállítások → Kamera → Formátumok → „Leginkább kompatibilis”. Ez a képernyőfelvételre is vonatkozik.`,
    };
  return null;
}

/** The whole message as one line (for the server's error response). */
export const problemText = (p: MediaProblem) => [p.title, p.lead, ...(p.options ?? []), p.after].filter(Boolean).join(" ");
