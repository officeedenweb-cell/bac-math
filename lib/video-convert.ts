/**
 * Converts a video in the browser to what every browser plays and loads fast: MP4, H.264,
 * at most 720p, mono AAC, as small as the content allows (screen recordings of a
 * whiteboard need little). Every uploaded video goes through it unless it is already
 * like that (isOptimal). Uses the device's video hardware (WebCodecs via
 * Mediabunny), so a few-minute video takes about a minute. Nothing leaves the computer.
 * Browser-only; the library is loaded only when a conversion is needed.
 */
import { MAX_MEDIA_MB } from "./media-rules";

/** Thrown with a Hungarian message the upload form shows as is. */
export class ConvertError extends Error {
  /** The browser cannot do it (e.g. Firefox and HEVC): show the manual options instead. */
  constructor(message: string, readonly unsupported = false) {
    super(message);
  }
}

/** Leave some room under the storage limit (container overhead, rounding). */
const TARGET_BYTES = (MAX_MEDIA_MB - 4) * 1024 * 1024;
/** A ceiling only: still writing on a board needs far less (≈ 300 kbit/s), only motion uses more. */
const MAX_VIDEO_BITRATE = 1_000_000;
const MIN_VIDEO_BITRATE = 250_000; // below this the writing gets blurry
const AUDIO_BITRATE = 64_000; // mono speech
/** Already optimal: H.264, within 720p, at most this much in total (video + audio). */
const OPTIMAL_TOTAL_BITRATE = 1_200_000;

/** Long side at most 1280, short side at most 720; never upscaled; even numbers (the encoder needs them). */
function fitSize(w: number, h: number) {
  const landscape = w >= h;
  const scale = Math.min(1, (landscape ? 1280 : 720) / w, (landscape ? 720 : 1280) / h);
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(w), height: even(h) };
}

export const canConvertInBrowser = () => typeof window !== "undefined" && "VideoEncoder" in window && "VideoDecoder" in window;

/**
 * True when the video needs no conversion: H.264, at most 1280×720 (either way round), and
 * small for its length. False when it should be converted; null when it cannot be read.
 */
export async function isOptimal(file: File): Promise<boolean | null> {
  if (!canConvertInBrowser()) return null;
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return null;
    const [codec, w, h, seconds] = await Promise.all([track.getCodec(), track.getDisplayWidth(), track.getDisplayHeight(), input.computeDuration()]);
    const fits = Math.max(w, h) <= 1280 && Math.min(w, h) <= 720;
    return codec === "avc" && fits && seconds > 0 && (file.size * 8) / seconds <= OPTIMAL_TOTAL_BITRATE;
  } catch {
    return null;
  } finally {
    input.dispose?.();
  }
}

export async function convertForWeb(file: File, onProgress: (fraction: number) => void): Promise<File> {
  if (!canConvertInBrowser()) throw new ConvertError("Ez a böngésző nem tud videót átalakítani.", true);
  const mb = await import("mediabunny");

  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack().catch(() => null);
    if (!track) throw new ConvertError("Ebben a fájlban nem találtunk videót.");
    if (!(await track.canDecode())) throw new ConvertError("Ez a böngésző nem tudja beolvasni ezt a videót.", true);

    const { width, height } = fitSize(await track.getDisplayWidth(), await track.getDisplayHeight());
    if (!(await mb.canEncodeVideo("avc", { width, height }))) throw new ConvertError("Ez a böngésző nem tud H.264 videót készíteni.", true);

    // Bitrate from the length, so the result fits the limit (a 2-minute video gets the full quality).
    const seconds = Math.max(1, await input.computeDuration());
    const videoBitrate = Math.min(MAX_VIDEO_BITRATE, Math.floor((TARGET_BYTES * 8) / seconds) - AUDIO_BITRATE);
    if (videoBitrate < MIN_VIDEO_BITRATE)
      throw new ConvertError(
        `A videó ${Math.round(seconds / 60)} perces – ennyi ${MAX_MEDIA_MB} MB-ba olvasható minőségben nem fér bele. Vágd két részre, és töltsd fel külön.`,
      );

    const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target: new mb.BufferTarget() });
    const conversion = await mb.Conversion.init({
      input,
      output,
      tracks: "primary",
      video: { codec: "avc", width, height, fit: "fill", bitrate: videoBitrate, forceTranscode: true },
      audio: { codec: "aac", bitrate: AUDIO_BITRATE, numberOfChannels: 1 },
    });
    if (!conversion.isValid) throw new ConvertError("Ezt a videót nem sikerült átalakítani.", true);
    conversion.onProgress = (p) => onProgress(Math.min(1, Math.max(0, p)));
    await conversion.execute();

    const buffer = output.target.buffer;
    if (!buffer) throw new ConvertError("Ezt a videót nem sikerült átalakítani.");
    const name = file.name.replace(/\.[^.]+$/, "") + ".mp4";
    return new File([buffer], name, { type: "video/mp4", lastModified: Date.now() });
  } finally {
    input.dispose?.();
  }
}
