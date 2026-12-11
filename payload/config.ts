/**
 * Shared Payload config (collections, admin, i18n). The database and email
 * adapters are injected, so the same config runs on Supabase/Resend in the app
 * and on a throwaway SQLite database in tests.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hu } from "@payloadcms/translations/languages/hu";
import type { Config, DatabaseAdapterObj, EmailAdapter, Plugin } from "payload";
import { Groups } from "./collections/Groups";
import { PracticeSets } from "./collections/PracticeSets";
import { WeeklyPractice } from "./collections/WeeklyPractice";
import { FlashcardDecks, FlashcardProgress } from "./collections/Flashcards";
import { Quizzes } from "./collections/Quizzes";
import { Tests } from "./collections/Tests";
import { TopicGroups } from "./collections/TopicGroups";
import { ExamProfiles, ExamSessions, FormulaCategories } from "./collections/ResourceLists";
import { Topics } from "./collections/Topics";
import { Media, Resources, Users } from "./collections/misc";
import { importEndpoints } from "./endpoints/import";
import { resultEndpoints } from "./endpoints/results";
import { adminToolEndpoints } from "./endpoints/admin-tools";
import { familyEndpoints } from "./endpoints/family";
import { weeklyCronEndpoint } from "./endpoints/weekly";
import { flashcardEndpoints } from "./endpoints/flashcards";
import { Results } from "./collections/Results";
import { SiteTexts } from "./globals/SiteTexts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Largest file the teacher can upload (videos, PDFs). */
export const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;

export function appConfig(opts: {
  db: DatabaseAdapterObj;
  email?: EmailAdapter;
  secret: string;
  plugins?: Plugin[];
}): Config {
  return {
    admin: {
      user: Users.slug,
      importMap: { baseDir: root },
      meta: {
        titleSuffix: " – BACmath tanári felület",
        icons: [{ rel: "icon", type: "image/png", url: "/logo-mark.png" }],
      },
      components: {
        graphics: {
          Logo: "/payload/components/Brand#BrandLogo",
          Icon: "/payload/components/Brand#BrandIcon",
        },
        providers: ["/payload/components/AdminFonts#AdminFonts"],
        beforeLogin: ["/payload/components/Brand#LoginNote"],
        // Everyday tasks first, then the content lists, then a link to the site.
        // Then what needs regular attention (weekly practice, decks to review), with its state.
        beforeNavLinks: ["/payload/components/ImportNav#QuickNavLinks", "/payload/components/WeeklyNav#WeeklyNav"],
        afterNavLinks: ["/payload/components/Brand#SiteNavLink"],
        beforeDashboard: ["/payload/components/Dashboard#WelcomeDashboard"],
        views: {
          upload: {
            Component: "/payload/components/UploadHub#UploadHubView",
            path: "/feltoltes",
            meta: { title: "Feltöltés" },
          },
          // Old address of the upload page (bookmarks): the same page.
          importDocx: {
            Component: "/payload/components/UploadHub#UploadHubView",
            path: "/import",
            meta: { title: "Feltöltés" },
          },
          videos: {
            Component: "/payload/components/VideoManager#VideoManagerView",
            path: "/megoldovideok",
            meta: { title: "Videók" },
          },
          topics: {
            Component: "/payload/components/TopicsOverview#TopicsOverviewView",
            path: "/temakorok-attekintes",
            meta: { title: "Témakörök áttekintése" },
          },
        },
      },
    },
    endpoints: [...importEndpoints, ...resultEndpoints, ...adminToolEndpoints, ...familyEndpoints, weeklyCronEndpoint, ...flashcardEndpoints],
    // Solution videos are 20–30 MB (Payload's default cap is 20 MB per file / 50 MB per request).
    upload: {
      limits: { fileSize: MAX_UPLOAD_BYTES },
      requestSizeLimit: MAX_UPLOAD_BYTES + 5 * 1024 * 1024,
    },
    i18n: { supportedLanguages: { hu }, fallbackLanguage: "hu" },
    // Sidebar order: Tartalom → Diákok → Haladó (groups appear in this order).
    collections: [
      Tests,
      Topics,
      TopicGroups,
      Quizzes,
      PracticeSets,
      WeeklyPractice,
      FlashcardDecks,
      Resources,
      FormulaCategories,
      ExamSessions,
      ExamProfiles,
      Groups,
      Results,
      FlashcardProgress,
      Users,
      Media,
    ],
    globals: [SiteTexts],
    secret: opts.secret,
    typescript: { outputFile: path.resolve(root, "payload-types.ts") },
    db: opts.db,
    email: opts.email,
    plugins: opts.plugins,
  };
}

/** Development fallback when no RESEND_API_KEY is set: print emails to the server console. */
export const consoleEmailAdapter: EmailAdapter = ({ payload }) => ({
  name: "console",
  defaultFromAddress: "noreply@bacmath.local",
  defaultFromName: "BACmath",
  sendEmail: async (message) => {
    // HTML-only emails (e.g. "forgot password"): print their links so they can be opened in development.
    const links = [
      ...String(message.html ?? "").matchAll(/href="([^"]+)"/g),
    ].map((m) => m[1].replace(/&amp;/g, "&"));
    const body =
      message.text ?? `(csak HTML) Linkek:\n${[...new Set(links)].join("\n")}`;
    payload.logger.info(
      `\n──── E-MAIL (fejlesztői mód, nem lett elküldve) ────\nCímzett: ${String(
        message.to
      )}\nTárgy: ${
        message.subject
      }\n\n${body}\n────────────────────────────────────────────────────`
    );
    return { ok: true };
  },
});
