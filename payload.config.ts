import { postgresAdapter } from "@payloadcms/db-postgres";
import { resendAdapter } from "@payloadcms/email-resend";
import { s3Storage } from "@payloadcms/storage-s3";
import { buildConfig } from "payload";
import { appConfig, consoleEmailAdapter } from "./payload/config";

if (!process.env.DATABASE_URI) {
  throw new Error("Hiányzik a DATABASE_URI a .env fájlból (Supabase → Connect → Session pooler connection string).");
}
if (!process.env.PAYLOAD_SECRET) {
  throw new Error("Hiányzik a PAYLOAD_SECRET a .env fájlból (egy hosszú, véletlen szöveg).");
}

// Uploaded files (videos, PDFs): by default in public/media (committed to Git, served
// by the CDN – see payload/collections/misc.ts). Setting all S3_* variables switches
// to Supabase Storage (needs a bucket) without other code changes.
const S3_KEYS = ["S3_BUCKET", "S3_ENDPOINT", "S3_REGION", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"] as const;
const useS3 = S3_KEYS.every((k) => process.env[k]);
if (process.env.S3_BUCKET && !useS3) {
  throw new Error(`Supabase Storage-hoz mind kell: ${S3_KEYS.join(", ")} (vagy töröld az S3_BUCKET sort a helyi tároláshoz).`);
}

export default buildConfig(
  appConfig({
    secret: process.env.PAYLOAD_SECRET,
    // Supabase transaction pooler (port 6543): many short-lived serverless connections are fine there.
    // Keep each process's pool small so parallel build workers / functions stay within limits.
    db: postgresAdapter({
      pool: { connectionString: process.env.DATABASE_URI, max: Number(process.env.DATABASE_POOL_MAX || 5) },
    }),
    // Without a Resend key (local development) emails are printed to the console instead of sent.
    email: process.env.RESEND_API_KEY
      ? resendAdapter({
          apiKey: process.env.RESEND_API_KEY,
          defaultFromAddress: process.env.EMAIL_FROM || "noreply@bacmath.ro",
          defaultFromName: "BACmath",
        })
      : consoleEmailAdapter,
    plugins: [
      s3Storage({
        enabled: useS3,
        // The browser uploads straight to the bucket (signed URL): no 4.5 MB request
        // limit on Vercel, so videos can be uploaded on the live admin too.
        clientUploads: true,
        collections: {
          // Files are served through /api/media/file/… (Payload access rules), which
          // redirects to a short-lived signed bucket URL: videos stream straight from storage.
          media: { signedDownloads: { expiresIn: 6 * 60 * 60 } },
        },
        bucket: process.env.S3_BUCKET ?? "",
        config: {
          endpoint: process.env.S3_ENDPOINT,
          region: process.env.S3_REGION,
          forcePathStyle: true, // required by Supabase Storage
          credentials: {
            accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
            secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
          },
        },
      }),
      // Same upload, but through our handler that shows 0–100 % (payload/components/UploadWithProgress.tsx).
      (config) => {
        for (const p of config.admin?.components?.providers ?? [])
          if (typeof p === "object" && p.path === "@payloadcms/storage-s3/client#S3ClientUploadHandler")
            p.path = "/payload/components/UploadWithProgress#UploadWithProgress";
        return config;
      },
    ],
  }),
);
