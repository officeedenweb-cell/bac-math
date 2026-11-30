import Link from "next/link";

/** "I accept the terms and the privacy notice" – required on registration and on setting a password. */
export function ConsentCheckbox({ text }: { text: string }) {
  return (
    <div className="rounded-xl bg-paper p-3">
      <label className="flex items-start gap-3 text-sm text-ink">
        <input name="consent" type="checkbox" required className="mt-1 h-4 w-4 shrink-0 accent-teal-600" />
        <span>{text}</span>
      </label>
      <p className="mt-2 pl-7 text-sm">
        <Link href="/felhasznalasi-feltetelek" target="_blank" className="font-semibold text-teal-700 hover:underline">
          Felhasználási feltételek
        </Link>{" "}
        ·{" "}
        <Link href="/adatvedelem" target="_blank" className="font-semibold text-teal-700 hover:underline">
          Adatvédelmi tájékoztató
        </Link>
      </p>
    </div>
  );
}
