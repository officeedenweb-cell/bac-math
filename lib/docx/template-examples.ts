/** Extra example values used by make-templates.ts and checked by verify-templates.ts. */

/** "Képlet" of the example practice set (1.5 Szakasz hossza): the distance of two points. */
export const PELDA_KEPLET = "$$AB=\\sqrt{{\\left(x_{B}-x_{A}\\right)}^{2}+{\\left(y_{B}-y_{A}\\right)}^{2}}$$";

/** Example rows for parts II and III (the teacher's 1st mock test; III. 1. c) shown as a proof). */
export interface ExampleTestRow {
  label: string;
  intro: string;
  prompt: string;
  hint: string;
  topic: string;
  /** Accepted answers, or ["Levezetés"] for a proof. */
  answers: string[];
  solution: string;
}
export const PELDA_TESZT_II: ExampleTestRow[] = [
  {
    "label": "1. a)",
    "intro": "Adott az $A(x)\\ =\\ \\left(\\begin{matrix}2x\\ +\\ 1 & 0 & 1\\\\2x\\ -\\ 1 & 1 & 1\\\\1 & -1 & 2\\end{matrix}\\right)$ mátrix, ahol x ∈ ℝ.",
    "prompt": "Számítsd ki az A(x) mátrix determinánsát!",
    "hint": "",
    "topic": "2.2",
    "answers": [
      "$4x + 3$"
    ],
    "solution": ""
  },
  {
    "label": "1. b)",
    "intro": "",
    "prompt": "Ha az A(-1) mátrix inverze a B mátrix, akkor B =",
    "hint": "",
    "topic": "2.3",
    "answers": [
      "B = $\\left(\\begin{matrix}-3 & 1 & 1\\\\-7 & 3 & 2\\\\-2 & 1 & 1\\end{matrix}\\right)$"
    ],
    "solution": ""
  },
  {
    "label": "1. c)",
    "intro": "",
    "prompt": "A det(A(x)) + det(A(x²)) = 5 egyenlet valós megoldása:",
    "hint": "",
    "topic": "2.4",
    "answers": [
      "$-\\frac{1}{2}$"
    ],
    "solution": ""
  },
  {
    "label": "2. a)",
    "intro": "A valós számok halmazán értelmezzük az $x\\ *\\ y\\ =\\ \\frac{-(2x\\ -\\ 1)(2y\\ -\\ 1)\\ +\\ 1}{2}$ asszociatív műveletet.",
    "prompt": "Számítsd ki: $\\frac{1}{2}$ * $(-\\frac{1}{2})\\ =$",
    "hint": "",
    "topic": "2.5",
    "answers": [
      "$\\frac{1}{2}$"
    ],
    "solution": ""
  },
  {
    "label": "2. b)",
    "intro": "",
    "prompt": "Mennyi az x valós szám értéke, ha (x - 1) * (-1) = x + 4 ?",
    "hint": "",
    "topic": "2.6",
    "answers": [
      "$x = 4$"
    ],
    "solution": ""
  },
  {
    "label": "2. c)",
    "intro": "",
    "prompt": "Számítsd ki: $-\\frac{1}{2026}$ * $(-\\frac{1}{2025})$ * $(-\\frac{1}{2024})$ * ... * $\\frac{1}{2026}\\ =$",
    "hint": "Keresd meg a művelet semleges vagy elnyelő elemét!",
    "topic": "2.7",
    "answers": [
      "$\\frac{1}{2}$"
    ],
    "solution": ""
  }
];
export const PELDA_TESZT_III: ExampleTestRow[] = [
  {
    "label": "1. a)",
    "intro": "Adott az f : (-1, +∞) → ℝ, $f(x)\\ =\\ \\frac{e^{x}}{x\\ +\\ 1}$ függvény.",
    "prompt": "Számítsd ki a függvény deriváltját!",
    "hint": "",
    "topic": "2.8",
    "answers": [
      "$f'(x)\\ =\\ \\frac{xe^{x}}{{(x\\ +\\ 1)}^{2}}$"
    ],
    "solution": ""
  },
  {
    "label": "1. b)",
    "intro": "",
    "prompt": "Írd fel az x = 0 abszcisszájú pontba húzott érintő egyenletét!",
    "hint": "",
    "topic": "2.9",
    "answers": [
      "$y = 1$"
    ],
    "solution": ""
  },
  {
    "label": "1. c)",
    "intro": "",
    "prompt": "Igazold, hogy $e^{x}-x\\ge 1$ minden $x\\in (-1,+\\infty)$ esetén!",
    "hint": "",
    "topic": "3.0",
    "answers": [
      "Levezetés"
    ],
    "solution": "Legyen $g(x)=e^{x}-x-1$. Ekkor $g'(x)=e^{x}-1$, és $g'(x)=0\\Leftrightarrow x=0$.\n$g$ csökkenő a $(-1,0]$ és növekvő a $[0,+\\infty)$ intervallumon, ezért $g(x)\\ge g(0)=0$, vagyis $e^{x}-x\\ge 1$."
  },
  {
    "label": "2. a)",
    "intro": "Adott az f : ℝ → ℝ, $f(x)\\ =\\ 2xe^{x^{2}\\ -\\ 1}$ függvény.",
    "prompt": "Számítsd ki az $∫\\ f(x)\\ \\cdot \\ e^{-x^{2}}\\ dx$ határozatlan integrált!",
    "hint": "",
    "topic": "3.1",
    "answers": [
      "$\\frac{x^{2}}{e}\\ +\\ C$"
    ],
    "solution": ""
  },
  {
    "label": "2. b)",
    "intro": "",
    "prompt": "Határozd meg az f függvény azon primitív függvényét, amelyre teljesül, hogy F(1) = -2!",
    "hint": "",
    "topic": "3.2",
    "answers": [
      "$F(x)\\ =\\ e^{x^{2}\\ -\\ 1}\\ -\\ 3$"
    ],
    "solution": ""
  },
  {
    "label": "2. c)",
    "intro": "",
    "prompt": "Számítsd ki az $∫\\ f(x)\\ \\cdot \\ f'(x)\\ dx$ határozatlan integrált!",
    "hint": "",
    "topic": "3.3",
    "answers": [
      "$2x^{2}e^{2x^{2}\\ -\\ 2}\\ +\\ C$"
    ],
    "solution": ""
  }
];
