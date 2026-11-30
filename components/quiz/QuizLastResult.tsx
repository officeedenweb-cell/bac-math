"use client";
import { useUser } from "@/lib/auth/client";
import { useStored, type QuizResult } from "@/lib/progress";

/** "Legutóbb: 7 / 10 · nov. 20." – the student's last result of a quiz (saved in this browser), or "not yet". */
export function QuizLastResult({ quizId }: { quizId: string }) {
  const user = useUser();
  const last = useStored<QuizResult>(user?.id, "quiz", quizId);
  if (last === undefined) return <span className="h-5" aria-hidden />; // server render / before hydration
  if (!last) return <span className="text-sm text-muted">Még nem töltötted ki</span>;
  const pct = last.total ? last.score / last.total : 0;
  return (
    <span className={`text-sm font-semibold ${pct >= 0.8 ? "text-ok-600" : pct >= 0.5 ? "text-gold-600" : "text-bad-600"}`}>
      Legutóbb: {last.score} / {last.total}
      <span className="font-normal text-muted"> · {new Date(last.date).toLocaleDateString("hu-HU", { month: "short", day: "numeric" })}</span>
    </span>
  );
}
