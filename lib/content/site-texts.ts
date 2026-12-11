/**
 * The main texts of the website, editable in the admin ("Oldalszövegek").
 * These are the defaults: the admin form starts from them, and the site falls
 * back to them for any field left empty. Placeholders in braces are filled in
 * by the site, e.g. {próbatétel} → "1. próbatétel".
 */

export type FeatureIcon = "test" | "target" | "video" | "pencil" | "check" | "shuffle" | "book" | "formula" | "chart";
/** Where a home page card leads (resolved by the site, e.g. "firstTest" → the first test's page). */
export type FeatureLink = "firstTest" | "tests" | "topics" | "practice" | "resources" | "register";

export interface PageHead {
  eyebrow: string;
  title: string;
  lead: string;
}

/** One package card (Ingyenes / Teljes csomag). An empty price shows "Hamarosan". */
export interface PlanCard {
  name: string;
  price: string;
  priceNote: string;
  lead: string;
  items: { text: string; soon?: boolean | null }[];
  button: string;
}

export interface SiteTexts {
  home: {
    eyebrow: string;
    titleMain: string;
    titleAccent: string;
    lead: string;
    trialButton: string;
    registerButton: string;
    trialNote: string;
    featuresEyebrow: string;
    featuresTitle: string;
    features: { icon: FeatureIcon; link: FeatureLink; title: string; text: string }[];
    howTitle: string;
    steps: { title: string; text: string }[];
    topicsEyebrow: string;
    topicsTitle: string;
    ctaGuestTitle: string;
    ctaGuestText: string;
    ctaMemberTitle: string;
    ctaMemberText: string;
  };
  test: {
    guestNote: string;
    offerTitle: string;
    offerLead: string;
    offerItems: { text: string }[];
    offerRegister: string;
    offerLogin: string;
  };
  plans: {
    eyebrow: string;
    title: string;
    lead: string;
    free: PlanCard;
    full: PlanCard;
    note: string;
  };
  pages: { tests: PageHead; topics: PageHead; practice: PageHead; quizzes: PageHead; resources: PageHead; children: PageHead };
  legal: { consent: string; privacyTitle: string; privacyBody: string; termsTitle: string; termsBody: string };
}

const PRIVACY = `Ez a minta szöveg: a szögletes zárójeles részeket ki kell tölteni, és közzététel előtt jogásszal érdemes átnézetni.

## Ki kezeli az adataidat?
Az adatkezelő: [Üzemeltető neve], [székhely], [adószám]. Elérhetőség: [e-mail cím].

## Milyen adatokat kezelünk?
- a neved és az e-mail címed (a fiókodhoz),
- a jelszavad titkosított (visszafejthetetlen) formában,
- a próbatételek és kvízek eredményeit, feladatonként a válaszaiddal,
- ha a tanárod felvett egy csoportba: a csoport nevét,
- ha meghívtad a szülődet (vagy a tanárod megadta): a szülő e-mail címét és a kapcsolatot közted és a szülőd között.

## Mire használjuk?
A fiókod működtetésére, a tananyagokhoz való hozzáférés biztosítására, az eredményeid megjelenítésére neked, a szülődnek és a tanárodnak, valamint a szolgáltatással kapcsolatos e-mailek (meghívó, jelszó-visszaállítás) küldésére. Reklámot nem küldünk, az adataidat nem adjuk el.

## Jogalap
A szolgáltatás nyújtása (szerződés teljesítése), illetve a hozzájárulásod. 16 év alatti diák esetén a regisztrációhoz a szülő vagy gondviselő hozzájárulása szükséges.

## Kik férnek hozzá?
Rajtad kívül a tanárod (az oldal üzemeltetője) és – ha van – a szülői fiók. Adatfeldolgozóink: Supabase (adatbázis és fájltárolás, EU), Vercel (tárhely), Resend (e-mail küldés)[, Netopia (online fizetés)].

## Meddig őrizzük?
Amíg a fiókod létezik. A fiók törlésekor az eredményeid is törlődnek.

## Sütik
Csak a bejelentkezéshez szükséges sütit használjuk, és a böngésződben eltároljuk a legutóbbi eredményedet. Követő vagy hirdetési sütit nem használunk.

## A jogaid
Kérheted az adataid másolatát, helyesbítését vagy törlését, és visszavonhatod a hozzájárulásodat: írj a(z) [e-mail cím] címre. Panasszal a román adatvédelmi hatósághoz (ANSPDCP) fordulhatsz.`;

const TERMS = `Ez a minta szöveg: a szögletes zárójeles részeket ki kell tölteni, és közzététel előtt jogásszal érdemes átnézetni.

## A szolgáltatás
A BACmath online felkészítő a román matematika érettségire (Természettudományok profil), magyar nyelven: próbatételek, megoldóvideók, gyakorló feladatok, kvízek és segédanyagok. Üzemeltető: [Üzemeltető neve], [székhely].

## Regisztráció és fiók
A regisztráció ingyenes. A fiók személyes, a jelszavadat ne add át másnak. 16 év alatt a regisztrációhoz szülői hozzájárulás szükséges.

## Ingyenes és teljes hozzáférés
Az ingyenes fiókkal az ingyenesnek jelölt anyagok érhetők el. A teljes hozzáférést a tanárod csoportja adja, vagy előfizetéssel vásárolható meg [ár, időtartam, lemondás feltételei].

## A tartalom
A feladatok, videók és szövegek szerzői jogi védelem alatt állnak; csak saját tanulásra használhatók, nem terjeszthetők tovább.

## Felelősség
Igyekszünk hibátlan tartalmat adni, de az érettségi eredményéért felelősséget nem vállalunk.

## Változások és kapcsolat
A feltételek változásáról e-mailben értesítünk. Kérdés esetén: [e-mail cím].`;

export const SITE_TEXT_DEFAULTS: SiteTexts = {
  home: {
    eyebrow: "Matematika érettségi · Természettudományok",
    titleMain: "Oldd meg. Lásd, hol hibáztál.",
    titleAccent: "Gyakorold be.",
    lead: "Online próbatételek a matek érettségire, magyarul. Minden hibás válasz után pontosan megmutatjuk, mit nézz meg: a megoldóvideót, a gyakorló feladatokat és az ellenőrző kvízt.",
    trialButton: "Próbáld ki regisztráció nélkül",
    registerButton: "Ingyenes regisztráció",
    trialNote: "{próbatétel}, I. rész – 6 feladat, bejelentkezés nélkül. Az eredményt a végén azonnal látod.",
    featuresEyebrow: "Mit találsz itt?",
    featuresTitle: "Minden, ami a felkészüléshez kell",
    features: [
      { icon: "test", link: "firstTest", title: "Próbatételek", text: "Oldd meg egyben a teljes tételt, mint az érettségin, vagy részenként (I., II., III. rész). A választ te írod be, az eredményt a végén látod." },
      { icon: "target", link: "firstTest", title: "Hibajelző", text: "Minden hibás válasz után megmondjuk, melyik témakört nézd át – és odavezetünk: videó, gyakorló feladatok, kvíz." },
      { icon: "video", link: "topics", title: "Megoldóvideók", text: "Minden próbatétel-feladathoz rövid videó, amely lépésről lépésre megmutatja a megoldást." },
      { icon: "pencil", link: "topics", title: "Gyakorló feladatok", text: "Témakörönként feladatsorok – a válasz és a megoldás kattintásra nyílik, hogy előbb magad próbálkozz." },
      { icon: "check", link: "topics", title: "Ellenőrző kvízek", text: "Feleletválasztós kvíz minden témakörhöz. A válaszok sorrendje minden indításkor változik." },
      { icon: "shuffle", link: "practice", title: "Vegyes gyakorlás", text: "Véletlen kvízkérdések vagy gyakorló feladatok – az összes vagy a kiválasztott témakörökből, annyi, amennyit kérsz." },
      { icon: "book", link: "resources", title: "Segédanyagok", text: "Képletgyűjtemény és a korábbi évek hivatalos érettségi tételei, letölthető PDF-ben." },
      { icon: "formula", link: "firstTest", title: "Képletek beírása", text: "Gyökök, törtek, hatványok gombokkal – és egy súgó, amely megmutatja, hogyan értjük, amit beírtál." },
      { icon: "chart", link: "tests", title: "Eredményeid", text: "Bejelentkezve megjegyezzük a legutóbbi eredményedet minden próbatételnél és kvíznél." },
    ],
    howTitle: "Hogyan működik?",
    steps: [
      { title: "Oldd meg a próbatételt", text: "Egyben vagy részenként, mint az érettségin. A választ te írod be, az eredményt a végén látod." },
      { title: "Nézd meg, hol hibáztál", text: "Feladatonként látod a helyes választ, és hogy melyik témakörben kell még erősödnöd." },
      { title: "Gyakorolj célzottan", text: "Megoldóvideó, gyakorló feladatok megoldással, ellenőrző kvíz és vegyes gyakorlás minden témakörhöz." },
    ],
    topicsEyebrow: "Témakörök",
    topicsTitle: "Az érettségi témakörei",
    ctaGuestTitle: "Kezdd most – ingyen",
    ctaGuestText: "Próbáld ki az I. részt regisztráció nélkül, vagy regisztrálj, és nyitva áll minden: videók, gyakorló feladatok, kvízek.",
    ctaMemberTitle: "Folytasd, ahol abbahagytad",
    ctaMemberText: "Oldj meg egy próbatételt, vagy gyakorolj véletlen kérdésekkel a témakörökből.",
  },
  test: {
    guestNote:
      "Próbáld ki regisztráció nélkül! Az I. rész mind a 6 feladatát megoldhatod. A megoldóvideókhoz, a gyakorló feladatokhoz, a kvízekhez és a többi próbatételhez ingyenes regisztráció kell.",
    offerTitle: "Folytasd ingyen – regisztrálj!",
    offerLead: "Regisztráció után minden hibás feladatnál megmutatjuk, mit nézz meg, és ott is van:",
    offerItems: [
      { text: "megoldóvideó minden feladathoz" },
      { text: "gyakorló feladatok megoldással" },
      { text: "ellenőrző kvíz minden témakörhöz" },
      { text: "vegyes gyakorlás véletlen kérdésekkel" },
      { text: "a teljes tétel (I–III. rész) és további próbatételek" },
      { text: "az eredményeid mentése" },
    ],
    offerRegister: "Ingyenes regisztráció",
    offerLogin: "Már van fiókom",
  },
  plans: {
    eyebrow: "Csomagok",
    title: "Válaszd ki, hogyan készülsz",
    lead: "Regisztrálj ingyen, és kezdd el a felkészülést. Ha mindenre szükséged van, a Teljes csomag mindent megnyit.",
    free: {
      name: "Ingyenes",
      price: "0 lej",
      priceNote: "regisztrációval",
      lead: "Ismerkedj meg az oldallal, és gyakorolj az ingyenes anyagokból.",
      items: [
        { text: "Az ingyenesnek jelölt próbatételek, kiértékeléssel" },
        { text: "Témakörök, gyakorló feladatok és ellenőrző kvízek" },
        { text: "Vegyes gyakorlás véletlen kérdésekkel" },
        { text: "Képletgyűjtemény és korábbi érettségi tételek PDF-ben" },
        { text: "Az eredményeid mentése" },
      ],
      button: "Ingyenes regisztráció",
    },
    full: {
      name: "Teljes csomag",
      price: "",
      priceNote: "Az árat hamarosan közöljük.",
      lead: "Minden, ami a sikeres érettségihez kell – egy helyen.",
      items: [
        { text: "Minden, ami az Ingyenes csomagban" },
        { text: "Az összes próbatétel és témakör" },
        { text: "Megoldóvideó minden feladathoz" },
        { text: "Heti gyakorló – minden héten új feladatsor" },
        { text: "Képletkártyák – tanuld meg játékosan a képleteket", soon: true },
      ],
      button: "Hamarosan",
    },
    note: "A tanárod csoportjában lévő diákok a Teljes csomagot ingyen kapják meg.",
  },
  pages: {
    tests: {
      eyebrow: "Érettségi szimuláció",
      title: "Próbatételek",
      lead: "Teljes érettségi tételek részenként. Oldd meg online, a végén megmutatjuk, melyik témakört kell még gyakorolnod.",
    },
    topics: {
      eyebrow: "Témakörök",
      title: "Témakörök",
      lead: "Minden témakörhöz megoldóvideók, gyakorló feladatok megoldással és egy ellenőrző kvíz tartozik.",
    },
    practice: {
      eyebrow: "Véletlen kérdések",
      title: "Vegyes gyakorlás",
      lead: "Válaszd ki, miből kérsz feladatokat: kvízkérdésekből vagy gyakorló feladatokból, egy vagy több témakörből, és azt is, hogy hányat. Minden indításkor új, véletlen sorozatot kapsz.",
    },
    quizzes: {
      eyebrow: "Ismétlés",
      title: "Ellenőrző kvízek",
      lead: "Minden témakörhöz egy rövid kvíz. Itt látod, melyiket töltötted már ki és milyen eredménnyel – ha valamelyik nem megy, a témakör oldalán ott a videó és a gyakorló feladatok.",
    },
    resources: {
      eyebrow: "Letölthető anyagok",
      title: "Segédanyagok",
      lead: "Képletgyűjtemény és a korábbi évek hivatalos érettségi tételei PDF-ben.",
    },
    children: {
      eyebrow: "Szülői fiók",
      title: "Gyerekeim",
      lead: "A gyermeke kitöltött próbatételei és kvízei: mikor, milyen eredménnyel, feladatonként a válaszaival, és melyik témakörben erős vagy gyengébb.",
    },
  },
  legal: {
    consent: "Elolvastam és elfogadom a Felhasználási feltételeket és az Adatvédelmi tájékoztatót. 16 év alatt a szülőm hozzájárult a regisztrációhoz.",
    privacyTitle: "Adatvédelmi tájékoztató",
    privacyBody: PRIVACY,
    termsTitle: "Felhasználási feltételek",
    termsBody: TERMS,
  },
};

/** "{próbatétel}, I. rész" + { próbatétel: "1. próbatétel" } → "1. próbatétel, I. rész". */
export const fillText = (text: string, values: Record<string, string>) =>
  text.replace(/\{([^}]+)\}/g, (m, key: string) => values[key.trim()] ?? m);
