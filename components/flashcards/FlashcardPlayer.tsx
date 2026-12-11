"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { MathText } from "@/components/MathText";
import type { Flashcard } from "@/lib/data/flashcards";
import { roundOrder, type DeckProgress } from "@/lib/flashcards";

type Phase = "loading" | "playing" | "done";

/**
 * One round of a deck: every card once (the ones not known last time first). Click
 * (or Space) flips the card; then "Még gyakorlom" (1) or "Tudtam" (2). Each answer is
 * saved right away (one after the other). At the end: the result, and the option to
 * go through the cards not known once more.
 */
export function FlashcardPlayer({ deckId, cards }: { deckId: string; cards: Flashcard[] }) {
  const [round, setRound] = useState<Flashcard[]>([]);
  const [pos, setPos] = useState(0);
  const [missed, setMissed] = useState<Flashcard[]>([]);
  const [phase, setPhase] = useState<Phase>("loading");
  const [flipped, setFlipped] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  const start = useCallback((list: Flashcard[]) => {
    setRound(list);
    setPos(0);
    setMissed([]);
    setFlipped(false);
    setPhase("playing");
  }, []);

  // The saved answers decide the order: not known last time first, then new cards, then the rest.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let p: DeckProgress = {};
      try {
        const res = await fetch("/api/flashcards/progress", { credentials: "include", cache: "no-store" });
        if (res.ok) p = ((await res.json()) as Record<string, DeckProgress>)[deckId] ?? {};
      } catch {
        // Offline: just a mixed order; answers will still try to save.
      }
      if (!cancelled) start(roundOrder(cards, p));
    })();
    return () => {
      cancelled = true;
    };
  }, [deckId, cards, start]);

  const card = round[pos];

  const answer = useCallback(
    (known: boolean) => {
      if (!card || !flipped) return;
      if (!known) setMissed((m) => [...m, card]);
      setFlipped(false);
      if (pos + 1 >= round.length) setPhase("done");
      else setPos(pos + 1);
      // Saved one after the other, so quick answers cannot overwrite each other.
      saving.current = saving.current.then(() =>
        fetch("/api/flashcards/review", {
          method: "POST",
          credentials: "include",
          // Still sent if the student leaves the page right after answering.
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deck: Number(deckId), card: card.id, known }),
        })
          .then((r) => setSaveError(!r.ok))
          .catch(() => setSaveError(true)),
      );
    },
    [card, flipped, pos, round.length, deckId],
  );

  // Keyboard: Space/Enter flips, 1 = Még gyakorlom, 2 = Tudtam.
  useEffect(() => {
    if (phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "BUTTON"].includes(e.target.tagName) && e.key !== "1" && e.key !== "2") return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === "1") answer(false);
      else if (e.key === "2") answer(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, answer]);

  const knownCount = round.length - missed.length;

  return (
    <div className="mx-auto max-w-2xl">
      {phase === "playing" && (
        <>
          <div className="flex items-end justify-between text-sm text-muted">
            <span>
              <strong className="text-navy-800">{pos + 1}.</strong> / {round.length} kártya
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-navy-50" aria-hidden>
            <div className="h-full rounded-full bg-teal-500 transition-all" style={{ width: `${(pos / round.length) * 100}%` }} />
          </div>
        </>
      )}

      {phase === "loading" && <div className="mt-6 h-72 animate-pulse rounded-3xl bg-navy-50" aria-label="Betöltés…" />}

      {phase === "playing" && card && (
        <>
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? "A kártya hátoldala – kattints a megfordításhoz" : "A kártya eleje – kattints a megfordításhoz"}
            className="group mt-6 block w-full [perspective:1600px]"
          >
            <div
              className={`relative min-h-72 w-full transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none ${
                flipped ? "[transform:rotateY(180deg)]" : ""
              }`}
            >
              <div className="absolute inset-0 flex flex-col items-center justify-center rounded-3xl border border-line bg-white p-8 text-center shadow-lg shadow-navy-900/5 [backface-visibility:hidden]">
                <span className="eyebrow">Mi a képlet?</span>
                <p className="mt-4 font-display text-xl font-semibold text-navy-800 sm:text-2xl">
                  <MathText text={card.front} />
                </p>
                <span className="mt-6 text-sm text-muted">Gondold végig, aztán fordítsd meg (kattintás vagy szóköz)</span>
              </div>
              <div className="absolute inset-0 flex flex-col items-center justify-center overflow-auto rounded-3xl border-2 border-teal-500 bg-white p-8 text-center shadow-lg shadow-teal-900/5 [backface-visibility:hidden] [transform:rotateY(180deg)]">
                <span className="text-sm text-muted">
                  <MathText text={card.front} />
                </span>
                <div className="mt-4 text-xl text-ink sm:text-2xl">
                  <MathText text={card.back} large />
                </div>
                {card.note && (
                  <p className="mt-4 text-sm text-muted">
                    <MathText text={card.note} />
                  </p>
                )}
              </div>
            </div>
          </button>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => answer(false)} disabled={!flipped} className="btn-secondary py-3 disabled:opacity-40">
              Még gyakorlom <span className="ml-1 hidden text-xs text-muted sm:inline">(1)</span>
            </button>
            <button type="button" onClick={() => answer(true)} disabled={!flipped} className="btn-primary py-3 disabled:opacity-40">
              Tudtam <span className="ml-1 hidden text-xs opacity-80 sm:inline">(2)</span>
            </button>
          </div>
          {!flipped && <p className="mt-3 text-center text-sm text-muted">Előbb fordítsd meg a kártyát, utána jelöld, hogy tudtad-e.</p>}
        </>
      )}

      {phase === "done" && (
        <div className="card mt-2 p-8 text-center">
          <p className="font-display text-2xl font-bold text-navy-800">
            {missed.length === 0 ? "Mindet tudtad! 🎉" : `${knownCount} / ${round.length} kártyát tudtál`}
          </p>
          <p className="mt-2 text-muted">
            {missed.length === 0
              ? "Szép munka! Pár nap múlva érdemes újra átnézni, hogy biztosan megmaradjon."
              : "Amit most nem tudtál, legközelebb a kör elejére kerül."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {missed.length > 0 && (
              <button type="button" onClick={() => start(missed)} className="btn-primary">
                Még egyszer a nem tudottak ({missed.length})
              </button>
            )}
            <button type="button" onClick={() => start(roundOrder(cards, {}))} className="btn-secondary">
              Újra az egész pakli
            </button>
            <Link href="/kepletkartyak" className={missed.length ? "btn-ghost" : "btn-primary"}>
              Vissza a paklikhoz
            </Link>
          </div>
        </div>
      )}

      {saveError && <p className="mt-4 text-center text-sm text-bad-600">Az eredményt most nem sikerült menteni – ellenőrizd az internetkapcsolatot.</p>}
    </div>
  );
}
