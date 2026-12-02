"use client";
import { useConfig, useEffectEvent, useUploadHandlers } from "@payloadcms/ui";
import { formatAdminURL } from "payload/shared";
import { type ReactNode, useEffect, useSyncExternalStore } from "react";

/**
 * Replaces the storage-s3 client upload handler (see payload.config.ts): the same steps –
 * ask the server for a signed URL, then PUT the file straight to Supabase – but with
 * XMLHttpRequest, so the admin can show 0–100 % while a video is uploading.
 */

interface Upload {
  name: string;
  percent: number;
}
let uploads: Upload[] = [];
const listeners = new Set<() => void>();
const publish = (next: Upload[]) => {
  uploads = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function put(url: string, file: File, headers: Record<string, string> | undefined, onProgress: (p: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers ?? {})) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`A feltöltés nem sikerült (hibakód: ${xhr.status}).`));
    xhr.onerror = () => reject(new Error("A feltöltés megszakadt – ellenőrizd az internetkapcsolatot, és próbáld újra."));
    xhr.send(file);
  });
}

interface Props {
  children?: ReactNode;
  collectionSlug: "media";
  enabled?: boolean;
  serverHandlerPath: string;
}

export function UploadWithProgress({ children, collectionSlug, enabled, serverHandlerPath }: Props) {
  const { setUploadHandler } = useUploadHandlers();
  const {
    config: {
      routes: { api: apiRoute },
      serverURL,
    },
  } = useConfig();

  const init = useEffectEvent(() => {
    if (!enabled) return;
    setUploadHandler({
      collectionSlug,
      handler: async ({ docPrefix, file, updateFilename }) => {
        const res = await fetch(formatAdminURL({ apiRoute, path: serverHandlerPath as `/${string}`, serverURL }), {
          body: JSON.stringify({ collectionSlug, docPrefix, filename: file.name, filesize: file.size, mimeType: file.type }),
          credentials: "include",
          method: "POST",
        });
        if (!res.ok) {
          const { errors } = (await res.json()) as { errors: { message: string }[] };
          throw new Error(errors.map((e) => e.message).join(", "));
        }
        const { clientUploadContext, filename, headers, url } = await res.json();
        if (filename && filename !== file.name) updateFilename(filename);

        const entry: Upload = { name: file.name, percent: 0 };
        publish([...uploads, entry]);
        try {
          await put(url, file, headers, (percent) => publish(uploads.map((u) => (u === entry ? Object.assign(entry, { percent }) : u)).slice()));
        } finally {
          publish(uploads.filter((u) => u !== entry));
        }
        return { prefix: clientUploadContext.prefix, signedReceipt: clientUploadContext.signedReceipt };
      },
    });
  });
  useEffect(() => {
    init();
  }, []);

  return (
    <>
      {children}
      <UploadProgress />
    </>
  );
}

const noUploads: Upload[] = [];

function UploadProgress() {
  const list = useSyncExternalStore(subscribe, () => uploads, () => noUploads);
  if (!list.length) return null;
  return (
    <div className="bm-upload-progress" role="status" aria-live="polite">
      {list.map((u, i) => (
        <div key={i} className="bm-upload-progress__item">
          <div className="bm-upload-progress__head">
            <span className="bm-upload-progress__name">{u.percent < 100 ? `Feltöltés: ${u.name}` : `Mentés: ${u.name}`}</span>
            <strong>{u.percent}%</strong>
          </div>
          <div className="bm-upload-progress__bar">
            <div style={{ width: `${u.percent}%` }} />
          </div>
        </div>
      ))}
      <p>Ne zárd be az oldalt, amíg a feltöltés tart.</p>
    </div>
  );
}
