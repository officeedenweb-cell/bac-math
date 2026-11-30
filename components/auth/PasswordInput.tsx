"use client";
import { useState } from "react";

/** Password field with a show / hide button (the eye), so typos are easy to spot. */
export function PasswordInput({ name, autoComplete, minLength }: { name: string; autoComplete: string; minLength?: number }) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative block">
      <input name={name} type={shown ? "text" : "password"} autoComplete={autoComplete} minLength={minLength} required className="input pr-12" />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Jelszó elrejtése" : "Jelszó megjelenítése"}
        aria-pressed={shown}
        title={shown ? "Jelszó elrejtése" : "Jelszó megjelenítése"}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-navy-500 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-teal-100"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {shown && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </span>
  );
}
