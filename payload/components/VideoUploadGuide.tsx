import { CONVERTER_URL, MAX_MEDIA_MB } from "../../lib/media-rules";

/**
 * "Hogyan tölts fel videót?" – step by step, where videos are uploaded (the media form,
 * also in the Videók page's upload window) and at the top of the Videók page.
 * `open`: shown unfolded (in the upload form); folded on the Videók page.
 */
export function VideoUploadGuide({ open = false }: { open?: boolean }) {
  return (
    <details className="bm-guide" open={open}>
      <summary>Hogyan tölts fel videót? – útmutató</summary>
      <ol>
        <li>
          <b>iPaden / iPhone-on egyszer állítsd be</b> (a képernyőfelvételre is vonatkozik): Beállítások → Kamera → Formátumok →{" "}
          <b>„Leginkább kompatibilis”</b>. Ezután a felvételeidet átalakítás nélkül feltöltheted. (Alapból „Nagy hatékonyságú” – H.265 –
          formátumban rögzít; ezt feltöltéskor át kell alakítani.)
        </li>
        <li>
          <b>Bármilyen videót feltölthetsz</b> (iPad, iPhone, .mov, .mp4). Átalakítás után legfeljebb {MAX_MEDIA_MB} MB lehet – egy 10–15
          perces magyarázó videó is bőven belefér.
        </li>
        <li>
          <b>Átalakítani nem kell:</b> kiválasztás után minden videót automatikusan a lehető legkisebbre alakítunk (H.264, 720p), hogy
          a diákoknak gyorsan betöltsön – pár perces videónál kb. egy perc, a százalékot látod. Ez Safariban, Chrome-ban és Edge-ben működik.
          <details className="bm-guide__more">
            <summary>Firefoxot használsz, vagy nem sikerült az átalakítás?</summary>
            <ul>
              <li>
                <b>Online, bármilyen gépen:</b>{" "}
                <a href={CONVERTER_URL} target="_blank" rel="noreferrer">
                  CloudConvert – videó átalakítása MP4-re ↗
                </a>
                <br />
                <span className="bm-guide__steps">
                  Select File → válaszd ki a videót → a 🔧 (csavarkulcs) ikonnál: <b>Video Codec = x264</b> (ez fontos, különben H.265 marad!) és
                  Resolution = 1280x720 → Convert → Download.
                </span>
              </li>
              <li>
                <b>Macen:</b> nyisd meg a QuickTime Playerben → Fájl → Exportálás → 720p.
              </li>
              <li>
                <b>Windowson:</b> a beépített Clipchamp programban: Exportálás → 720p.
              </li>
            </ul>
          </details>
        </li>
        <li>
          <b>Feltöltés:</b> válaszd ki a fájlt (vagy húzd ide), írd be a <b>Megnevezést</b>, és nyomd meg a <b>Mentés</b> gombot (ha
          átalakítás volt, a zöld „Átalakítva” felirat után).
        </li>
        <li>
          <b>Várd meg a végét:</b> a jobb alsó sarokban látod, hány százaléknál tart. Ne zárd be az oldalt, amíg el nem mentődik.
        </li>
      </ol>
      <p className="bm-guide__tip">
        Tipp: a <b>Videók</b> oldalon (bal oldali menü) a feladat vagy témakör melletti <b>Videó feltöltése</b> gombbal a videó rögtön a helyére
        kerül.
      </p>
    </details>
  );
}
