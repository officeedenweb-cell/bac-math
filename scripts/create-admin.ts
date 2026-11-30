/**
 * Creates (or promotes) an admin account and sends it a "set your password" link,
 * the same way students are invited. With RESEND_API_KEY the link is emailed,
 * otherwise it is printed here.
 *
 * Usage: pnpm create-admin <email> [Név]
 */
import { getPayload } from "payload";
import { generatePassword, normalizeEmail } from "../lib/access/compute";
import { INVITE_LINK_DAYS, inviteEmail, setPasswordUrl } from "../lib/email/templates";
import config from "../payload.config";

async function main() {
  const [rawEmail, ...nameParts] = process.argv.slice(2);
  if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    console.error("Használat: pnpm create-admin <email> [Név]");
    process.exit(1);
  }
  const email = normalizeEmail(rawEmail);
  const role = "admin" as const;
  const name = nameParts.join(" ") || undefined;
  const payload = await getPayload({ config });

  const existing = await payload.find({ collection: "users", where: { email: { equals: email } }, limit: 1, overrideAccess: true });
  if (existing.docs[0]) {
    await payload.update({ collection: "users", id: existing.docs[0].id, data: { role, ...(name ? { name } : {}) }, overrideAccess: true });
    console.log(`~ ${email}: szerepkör beállítva → ${role}`);
  } else {
    await payload.create({
      collection: "users",
      data: { email, name, role, plan: "full", password: generatePassword(), mustChangePassword: false },
      overrideAccess: true,
    });
    console.log(`+ ${email}: új ${role} fiók`);
  }

  const token = await payload.forgotPassword({
    collection: "users",
    data: { email },
    disableEmail: true,
    expiration: INVITE_LINK_DAYS * 24 * 60 * 60 * 1000,
  });
  if (!token) throw new Error("Nem sikerült jelszóbeállító linket készíteni.");
  await payload.sendEmail({ to: email, ...inviteEmail({ email, token, groupName: "Adminok" }) });
  console.log(`\nJelszóbeállító link (${INVITE_LINK_DAYS} napig érvényes, egyszer használható):\n${setPasswordUrl(token)}\n`);
  console.log("Jelszóbeállítás után az admin felület: /admin");
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
