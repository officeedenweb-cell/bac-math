"use client";
/**
 * Website login against Payload's users collection (REST API, HTTP-only cookie).
 * Content access is decided on the server (components/auth/Protected); this
 * store only tells the UI who is logged in (header, account page, progress keys).
 */
import { useSyncExternalStore } from "react";
import type { Viewer } from "../access/viewer";

type State = Viewer | null | undefined; // undefined = not loaded yet

let state: State = undefined;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function load() {
  try {
    const res = await fetch("/api/users/access", { credentials: "include", cache: "no-store" });
    const json = (await res.json()) as { viewer: Viewer | null };
    state = json.viewer ?? null;
  } catch {
    state = null;
  }
  emit();
}

/** Re-reads the session (after login, logout or password change). */
export function refreshViewer() {
  loading = load();
  return loading;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (state === undefined && !loading) loading = load();
  return () => listeners.delete(cb);
}

/** `undefined` while loading, `null` when logged out. */
export function useViewer(): State {
  return useSyncExternalStore(subscribe, () => state, () => undefined);
}

/** The logged-in user (or null / undefined while loading). */
export function useUser() {
  const v = useViewer();
  return v === undefined ? undefined : v ? { ...v.user, id: String(v.user.id), access: v.access } : null;
}

async function errorMessage(res: Response, fallback: string) {
  try {
    const json = (await res.json()) as { errors?: { message?: string; data?: { errors?: { message?: string }[] } }[] };
    const e = json.errors?.[0];
    return e?.data?.errors?.[0]?.message || e?.message || fallback;
  } catch {
    return fallback;
  }
}

export async function login(email: string, password: string): Promise<Viewer> {
  const res = await fetch("/api/users/login", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  });
  if (!res.ok) throw new Error(res.status === 401 ? "Hibás e-mail cím vagy jelszó." : await errorMessage(res, "A belépés nem sikerült."));
  await refreshViewer();
  if (!state) throw new Error("A belépés nem sikerült.");
  return state;
}

export async function register(name: string, email: string, password: string): Promise<Viewer> {
  const res = await fetch("/api/users", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase(), password, termsAcceptedAt: new Date().toISOString() }),
  });
  if (!res.ok) {
    const msg = await errorMessage(res, "A regisztráció nem sikerült.");
    throw new Error(/email/i.test(msg) && /(unique|already|registered|foglalt|létezik)/i.test(msg) ? "Ezzel az e-mail címmel már van fiók. Lépj be!" : msg);
  }
  return login(email, password);
}

/** Stores that the logged-in user accepted the terms (invited accounts, after setting a password). */
export async function acceptTerms() {
  await fetch("/api/users/accept-terms", { method: "POST", credentials: "include" }).catch(() => {});
}

export async function logout() {
  await fetch("/api/users/logout", { method: "POST", credentials: "include" }).catch(() => {});
  state = null;
  emit();
}

/** Sets a new password for the logged-in user, then signs in again with it. */
export async function changePassword(newPassword: string): Promise<Viewer> {
  if (!state) throw new Error("Nem vagy bejelentkezve.");
  const { id, email } = state.user;
  const res = await fetch(`/api/users/${id}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: newPassword }),
  });
  if (!res.ok) throw new Error(await errorMessage(res, "A jelszó módosítása nem sikerült."));
  return login(email, newPassword);
}

/** Header label for the user's access. */
export function accessLabel(v: Viewer): string {
  if (v.user.role === "admin") return "Tanári fiók";
  if (v.user.role === "parent") return `Szülői fiók · ${v.family.length} gyerek`;
  if (v.access.all) return "Teljes hozzáférés";
  if (v.access.groups.length) return `Csoport: ${v.access.groups.join(", ")}`;
  return "Ingyenes csomag";
}

/** Sets a password with the one-time token from an invite / reset email. Payload logs the user in (cookie). */
export async function setPasswordWithToken(token: string, password: string): Promise<Viewer> {
  const res = await fetch("/api/users/reset-password", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, password }),
  });
  if (!res.ok) {
    throw new Error(
      res.status === 403 || res.status === 400
        ? "A link lejárt vagy már felhasználták. Kérj újat az „Elfelejtett jelszó” oldalon!"
        : await errorMessage(res, "A jelszó beállítása nem sikerült."),
    );
  }
  await refreshViewer();
  if (!state) throw new Error("A jelszó beállítása után a belépés nem sikerült. Próbálj belépni az új jelszóval!");
  return state;
}

/** Sends a reset link if the account exists (the answer never reveals whether it does). */
export async function requestPasswordReset(email: string): Promise<void> {
  await fetch("/api/users/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  }).catch(() => {});
}
