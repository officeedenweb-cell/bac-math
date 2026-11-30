import { DefaultTemplate } from "@payloadcms/next/templates";
import { Gutter } from "@payloadcms/ui";
import type { AdminViewServerProps } from "payload";
import type { ReactNode } from "react";
import { isStaffUser } from "../access";

/** Shared frame of the custom admin pages: admin layout (nav, header) + title + staff check. */
export function AdminPage({
  props: { initPageResult, params, searchParams },
  title,
  lead,
  children,
}: {
  props: AdminViewServerProps;
  title: string;
  lead?: ReactNode;
  children: ReactNode;
}) {
  const { req, permissions, visibleEntities, locale } = initPageResult;
  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={req.user ?? undefined}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <div className="bm-page">
          <h1>{title}</h1>
          {lead && <p className="bm-lead">{lead}</p>}
          {isStaffUser(req.user) ? children : <p>Ehhez az oldalhoz tanári vagy admin fiók szükséges.</p>}
        </div>
      </Gutter>
    </DefaultTemplate>
  );
}
