/** Hungarian transactional emails (HTML + plain text). */

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function layout(title: string, bodyHtml: string) {
  return `<!doctype html><html lang="hu"><body style="margin:0;background:#f7f9fc;font-family:Arial,Helvetica,sans-serif;color:#1d2733">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f9fc;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e3e8ef;border-radius:16px">
<tr><td style="padding:24px 28px 8px"><span style="font-size:22px;font-weight:bold;color:#1b365d">BAC<span style="color:#0f8a79">math</span></span></td></tr>
<tr><td style="padding:8px 28px 28px;font-size:16px;line-height:1.55">
<h1 style="font-size:20px;color:#1b365d;margin:8px 0 16px">${esc(title)}</h1>
${bodyHtml}
</td></tr></table>
<p style="font-size:12px;color:#5b6878;margin-top:16px">BACmath – matematika érettségi felkészítő</p>
</td></tr></table></body></html>`;
}

const button = (href: string, label: string) =>
  `<p style="margin:24px 0"><a href="${esc(href)}" style="background:#0f8a79;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:10px;display:inline-block">${esc(label)}</a></p>`;

/** Link to the page where the student chooses a password (one-time token). */
export const setPasswordUrl = (token: string) => `${siteUrl()}/jelszo-beallitasa?token=${encodeURIComponent(token)}`;

/** Invite lifetime (the link in the invite email) and normal "forgot password" link lifetime. */
export const INVITE_LINK_DAYS = 7;
export const RESET_LINK_HOURS = 1;

/**
 * New account created by the teacher. No password in the email: a one-time
 * link lets the student choose their own password (valid for INVITE_LINK_DAYS).
 */
export function inviteEmail(opts: { email: string; token: string; groupName: string }) {
  const url = setPasswordUrl(opts.token);
  const subject = "Hozzáférést kaptál a BACmath felkészítőhöz";
  const text = [
    "Szia!",
    "",
    `A tanárod felvett a(z) „${opts.groupName}” csoportba, így hozzáférsz a BACmath érettségi felkészítő anyagaihoz.`,
    "",
    `A fiókod e-mail címe: ${opts.email}`,
    "Kattints az alábbi linkre, és válassz jelszót – utána rögtön be is lépsz:",
    url,
    "",
    `A link ${INVITE_LINK_DAYS} napig érvényes és egyszer használható. Ha lejárt, a belépési oldalon az „Elfelejtett jelszó” gombbal kérhetsz újat.`,
    "",
    "Sikeres felkészülést!",
  ].join("\n");
  const html = layout(
    "Hozzáférést kaptál",
    `<p>Szia!</p>
<p>A tanárod felvett a(z) <strong>„${esc(opts.groupName)}”</strong> csoportba, így hozzáférsz a BACmath érettségi felkészítő anyagaihoz.</p>
<p>A fiókod e-mail címe: <strong>${esc(opts.email)}</strong></p>
<p>Kattints a gombra, és válassz jelszót – utána rögtön be is lépsz:</p>
${button(url, "Jelszó beállítása")}
<p style="color:#5b6878;font-size:14px">A link ${INVITE_LINK_DAYS} napig érvényes és egyszer használható. Ha lejárt, a belépési oldalon az „Elfelejtett jelszó” gombbal kérhetsz újat.</p>
<p style="color:#5b6878;font-size:12px;word-break:break-all">Ha a gomb nem működik, másold be ezt a címet a böngészőbe:<br>${esc(url)}</p>`,
  );
  return { subject, text, html };
}

/** "Forgot password" email (sent by Payload's forgot-password operation). */
export function passwordResetEmail(opts: { token: string }) {
  const url = setPasswordUrl(opts.token);
  const subject = "Új jelszó beállítása – BACmath";
  const html = layout(
    "Új jelszó beállítása",
    `<p>Szia!</p>
<p>Valaki (remélhetőleg te) új jelszót kért a BACmath fiókodhoz. Új jelszót az alábbi gombbal állíthatsz be:</p>
${button(url, "Új jelszó beállítása")}
<p style="color:#5b6878;font-size:14px">A link ${RESET_LINK_HOURS} óráig érvényes és egyszer használható. Ha nem te kérted, hagyd figyelmen kívül ezt a levelet – a jelszavad nem változik.</p>
<p style="color:#5b6878;font-size:12px;word-break:break-all">Ha a gomb nem működik, másold be ezt a címet a böngészőbe:<br>${esc(url)}</p>`,
  );
  return { subject, html };
}

/** Existing account added to a (new) group: no password, just a notice. */
export function accessGrantedEmail(opts: { groupName: string }) {
  const login = `${siteUrl()}/belepes`;
  const subject = "Új anyagokhoz kaptál hozzáférést a BACmath-on";
  const text = `Szia!\n\nA tanárod felvett a(z) „${opts.groupName}” csoportba, így új anyagokhoz férsz hozzá.\n\nBelépés a megszokott jelszavaddal: ${login}`;
  const html = layout(
    "Új anyagokhoz kaptál hozzáférést",
    `<p>Szia!</p><p>A tanárod felvett a(z) <strong>„${esc(opts.groupName)}”</strong> csoportba, így új anyagokhoz férsz hozzá.</p>${button(login, "Belépés")}<p style="color:#5b6878;font-size:14px">A megszokott jelszavaddal léphetsz be.</p>`,
  );
  return { subject, text, html };
}

/**
 * A parent's new account (invited together with their child, or by the child).
 * Same one-time "set your password" link as for students.
 */
export function parentInviteEmail(opts: { email: string; token: string; child: string }) {
  const url = setPasswordUrl(opts.token);
  const subject = "Szülői hozzáférés a BACmath felkészítőhöz";
  const text = [
    "Kedves Szülő!",
    "",
    `Szülői fiókot kapott a BACmath érettségi felkészítőn: követheti ${opts.child} eredményeit, és megnézheti, milyen feladatokat old meg.`,
    "",
    `A fiókja e-mail címe: ${opts.email}`,
    "Kattintson az alábbi linkre, és válasszon jelszót:",
    url,
    "",
    `A link ${INVITE_LINK_DAYS} napig érvényes és egyszer használható. Ha lejárt, a belépési oldalon az „Elfelejtett jelszó” gombbal kérhet újat.`,
  ].join("\n");
  const html = layout(
    "Szülői hozzáférés",
    `<p>Kedves Szülő!</p>
<p>Szülői fiókot kapott a BACmath érettségi felkészítőn: követheti <strong>${esc(opts.child)}</strong> eredményeit, és megnézheti, milyen feladatokat old meg.</p>
<p>A fiókja e-mail címe: <strong>${esc(opts.email)}</strong></p>
<p>Kattintson a gombra, és válasszon jelszót:</p>
${button(url, "Jelszó beállítása")}
<p style="color:#5b6878;font-size:14px">A link ${INVITE_LINK_DAYS} napig érvényes és egyszer használható. Ha lejárt, a belépési oldalon az „Elfelejtett jelszó” gombbal kérhet újat.</p>
<p style="color:#5b6878;font-size:12px;word-break:break-all">Ha a gomb nem működik, másolja be ezt a címet a böngészőbe:<br>${esc(url)}</p>`,
  );
  return { subject, text, html };
}

/** An existing parent account gets one more child. */
export function parentLinkedEmail(opts: { child: string }) {
  const login = `${siteUrl()}/gyerekeim`;
  const subject = "Új gyermek a BACmath szülői fiókjában";
  const text = `Kedves Szülő!\n\nMostantól ${opts.child} eredményeit is követheti a BACmath-on.\n\nBelépés a megszokott jelszavával: ${login}`;
  const html = layout(
    "Új gyermek a fiókjában",
    `<p>Kedves Szülő!</p><p>Mostantól <strong>${esc(opts.child)}</strong> eredményeit is követheti a BACmath-on.</p>${button(login, "Eredmények megtekintése")}<p style="color:#5b6878;font-size:14px">A megszokott jelszavával léphet be.</p>`,
  );
  return { subject, text, html };
}

/** Sunday reminder to the teacher: next week's practice set is not chosen yet. */
export function weeklyReminderEmail(opts: { weekLabel: string }) {
  const url = `${siteUrl()}/admin/collections/weekly-practice/create`;
  const subject = `Heti gyakorló: válaszd ki a jövő hetit (${opts.weekLabel})`;
  const fallback = "Ha nem választasz, hétfő reggel a rendszer véletlenszerűen kiválaszt egyet a gyakorló feladatsorok közül.";
  const text = [
    "Szia!",
    "",
    `A jövő hétre (${opts.weekLabel}) még nincs kiválasztva heti gyakorló.`,
    fallback,
    "",
    "Kiválasztás:",
    url,
  ].join("\n");
  const html = layout(
    "Válaszd ki a jövő heti gyakorlót",
    `<p>Szia!</p>
<p>A jövő hétre (<strong>${esc(opts.weekLabel)}</strong>) még nincs kiválasztva heti gyakorló.</p>
<p>${esc(fallback)}</p>
${button(url, "Heti gyakorló kiválasztása")}`,
  );
  return { subject, text, html };
}
