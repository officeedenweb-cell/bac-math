import { MathText } from "@/components/MathText";

/** The teacher's note to the student about one task ("Megjegyzés a diáknak"). */
export function TeacherHint({ text }: { text: string }) {
  return (
    <p className="mt-3 rounded-lg border-l-4 border-teal-500 bg-teal-50/60 px-3 py-2 text-sm text-navy-800">
      <MathText text={text} />
    </p>
  );
}
