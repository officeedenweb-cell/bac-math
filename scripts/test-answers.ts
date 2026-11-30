/** Unit checks for lib/answers/check.ts. Usage: pnpm test:answers */
import { answerShape, checkAnswer, checkAnswerDetailed, parseAnswer } from "../lib/answers/check";

let failures = 0;
const expect = (student: string, accepted: string[], want: boolean) => {
  const got = checkAnswer(student, accepted);
  if (got !== want) {
    failures++;
    console.log(`  ✗ „${student}” vs ${JSON.stringify(accepted)}: várt ${want}, kapott ${got}`);
  }
};

// Numbers
expect("-35", ["$-35$"], true);
expect("−35", ["$-35$"], true);
expect("35", ["$-35$"], false);
expect("2/45", ["$\\frac{2}{45}$"], true);
expect("4/90", ["$\\frac{2}{45}$"], true);
expect("0,5", ["$\\frac{1}{2}$"], true);
expect("3√3", ["$3\\sqrt{3}$"], true);
expect("√27", ["$3\\sqrt{3}$"], true);
expect("3*sqrt(3)", ["$3\\sqrt{3}$"], true);
expect("5,196", ["$3\\sqrt{3}$"], false); // approximations are not exact answers
expect("√2", ["$\\sqrt{2}$"], true);
expect("2", ["$\\sqrt{2}$"], false);
expect("π/2", ["$\\frac{\\pi}{2}$"], true);
expect("15 cm²", ["15"], true); // student adds a unit anyway: tolerated
expect("x = 2", ["2"], true);
expect("AB = √2", ["$\\sqrt{2}$"], true);
expect("a12 = -35", ["$-35$"], true);
expect("a_12 = -35", ["$-35$"], true);
expect("a12 = 35", ["$-35$"], false);
expect("T = 3√3", ["$3\\sqrt{3}$"], true);
expect("-35", ["$a_{12}=-35$", "$-35$"], true);
expect("a12 = -35", ["$a_{12}=-35$"], true);
expect("1; 2", ["1; 2"], true);
expect("2; 1", ["1; 2"], true);
expect("1", ["1; 2"], false);
expect("", ["1"], false);
expect("abc", ["1"], false);

// Equalities ("Igazold, hogy…")
const eq = ["AB = BC = 10"];
expect("AB = BC = 10", eq, true);
expect("BA = BC = 10", eq, true);
expect("AB = CB = 10", eq, true);
expect("BC = AB = 10", eq, true);
expect("10 = AB = BC", eq, true);
expect("Igazolva (AB = BC = 10)", eq, true);
expect("AB=BC=10", eq, true);
expect("AB = AC = 10", eq, false);
expect("AB = BC = 12", eq, false);
expect("AB = BC", eq, false); // teacher can add "AB = BC" as a second accepted form
expect("AB = BC", ["AB = BC = 10", "AB = BC"], true);
expect("AB = BC = CA = 6", ["AB = BC = CA = 6"], true);
expect("CA = AB = BC = 6", ["AB = BC = CA = 6"], true);
expect("AB = BC = 6", ["AB = BC = CA = 6"], false);

// Expressions of x (parts II–III)
const det = ["$4x\\ +\\ 3$"];
expect("4x + 3", det, true);
expect("4x+3", det, true);
expect("3 + 4x", det, true);
expect("2(2x + 1,5)", det, true);
expect("det(A(x)) = 4x + 3", det, true);
expect("4x - 3", det, false);
expect("4x", det, false);
const deriv = ["$f'(x)\\ =\\ \\frac{xe^{x}}{{(x\\ +\\ 1)}^{2}}$"];
expect("xe^x/(x+1)^2", deriv, true);
expect("f'(x) = x*e^x/(x+1)^2", deriv, true);
expect("(x e^x)/(x^2 + 2x + 1)", deriv, true);
expect("e^x/(x+1)^2", deriv, false);
expect("y = 1", ["$y\\ =\\ 1$"], true);
expect("1", ["$y\\ =\\ 1$"], true);
expect("y = x + 1", ["$y\\ =\\ x\\ +\\ 1$"], true);
expect("y = 1 + x", ["$y = x + 1$"], true);
expect("y = 2x + 1", ["$y = x + 1$"], false);
const prim = ["$F(x)\\ =\\ e^{x^{2}\\ -\\ 1}\\ -\\ 3$"];
expect("F(x) = e^(x^2-1) - 3", prim, true);
expect("e^(x^2 - 1) - 3", prim, true);
expect("e^(x^2-1) - 2", prim, false);
expect("ln 7", ["$\\ln \\ 7$"], true);
expect("ln(7)", ["$\\ln \\ 7$"], true);
expect("7", ["$\\ln \\ 7$"], false);
expect("sin x cos x", ["$\\frac{\\sin 2x}{2}$"], true);
expect("cos^2 x", ["${\\cos}^{2}x$"], true);
expect("1 - sin^2 x", ["${\\cos}^{2}x$"], true);
expect("2", ["$\\log_{2} 4$"], true);

// Indefinite integrals: + C is required
const integ = ["$\\frac{x^{2}}{e}\\ +\\ C$"];
expect("x^2/e + C", integ, true);
expect("C + x^2/e", integ, true);
expect("x^2 * e^(-1) + c", integ, true);
expect("x^2/e", integ, false);
expect("x^2 + C", integ, false);
const integ2 = ["$2x^{2}e^{2x^{2}\\ -\\ 2}\\ +\\ C$"];
expect("2x^2 e^(2x^2-2) + C", integ2, true);
expect("2x^2e^(2x^2-2)+C", integ2, true);
expect("x^2 e^(2x^2-2) + C", integ2, false);
{
  const r = checkAnswerDetailed("x^2/e", integ);
  if (r.ok || r.note !== "missing-c") { failures++; console.log("  ✗ hiányzó + C megjegyzés"); }
  const w = checkAnswerDetailed("x^3/e", integ);
  if (w.ok || w.note) { failures++; console.log("  ✗ rossz függvény ne kapjon + C megjegyzést"); }
}

// Inequalities
const ineq = ["$e^{x}\\ -\\ x\\ \\ge \\ 1$"];
expect("e^x - x ≥ 1", ineq, true);
expect("e^x - x >= 1", ineq, true);
expect("e^x ≥ x + 1", ineq, true);
expect("x + 1 ≤ e^x", ineq, true);
expect("e^x - x ≤ 1", ineq, false);
expect("e^x - x > 1", ineq, false);
expect("e^x - x ≥ 0", ineq, false);

// Matrices
const inv = ["$B\\ =\\ \\left(\\begin{matrix}-3 & 1 & 1\\\\-7 & 3 & 2\\\\-2 & 1 & 1\\end{matrix}\\right)$"];
expect("$\\begin{pmatrix}-3 & 1 & 1\\\\-7 & 3 & 2\\\\-2 & 1 & 1\\end{pmatrix}$", inv, true);
expect("$\\begin{pmatrix}-3 & 1 & 1\\\\-7 & 3 & 2\\\\-2 & 1 & 2\\end{pmatrix}$", inv, false);
expect("$\\begin{pmatrix}-3 & 1\\\\-7 & 3\\end{pmatrix}$", inv, false);
expect("$\\begin{pmatrix}-6/2 & 1 & 1\\\\-7 & 3 & 2\\\\-2 & 1 & 1\\end{pmatrix}$", inv, true);
{
  const s = answerShape(inv);
  if (s.kind !== "matrix" || s.rows !== 3 || s.cols !== 3) { failures++; console.log("  ✗ mátrix alak: " + JSON.stringify(s)); }
  const c = answerShape(integ);
  if (c.kind !== "expr" || !c.withC) { failures++; console.log("  ✗ + C alak"); }
}

// Solution sets
const set = ["$x\\in \\{-3,\\ 2\\}$"];
expect("-3; 2", set, true);
expect("2; -3", set, true);
expect("{-3, 2}", set, true);
expect("x ∈ {2, -3}", set, true);
expect("S = {-3; 2}", set, true);
expect("x1 = -3; x2 = 2", set, true);
expect("x1 = 2, x2 = -3", set, true);
expect("{-3}", set, false);
expect("{3, 2}", set, false);
expect("m ∈ {-3, 2}", ["$m\\in \\{-3,\\ 2\\}$"], true);
expect("2; -4", ["$x_{1}=2,\\ x_{2}=-4$"], true);
expect("{1/8, 2}", ["$x\\in \\{\\frac{1}{8},\\ 2\\}$"], true);
expect("{ln 3}", ["$x = \\ln 3$"], true);
expect("{(3-√33)/4; (3+√33)/4}", ["$x\\in \\{\\frac{3-\\sqrt{33}}{4},\\ \\frac{3+\\sqrt{33}}{4}\\}$"], true);
expect("∅", ["$\\emptyset$"], true);
expect("nincs megoldás", ["∅"], true);
expect("{}", ["$S=\\emptyset$"], true);
expect("0", ["∅"], false);

// Limits, infinity
expect("+∞", ["$+\\infty$"], true);
expect("∞", ["$+\\infty$"], true);
expect("-∞", ["$+\\infty$"], false);
expect("-∞", ["$-\\infty$"], true);
expect("2", ["$\\lim_{x\\to 0} \\frac{f(x)-x}{f(x)+x} = 2$"], true);

// Intervals (monotonicity, image of a function, inequalities)
const img = ["$\\left(-\\infty,\\ \\frac{7}{2}\\right]$"];
expect("(-∞, 7/2]", img, true);
expect("(-∞; 3.5]", img, true);
expect("Im f = (-∞, 7/2]", img, true);
expect("(-∞, 7/2)", img, false);
expect("[0, 4]", ["$[0,4]$"], true);
expect("[0,4]", ["$[0,4]$"], true);
expect("(0, 4]", ["$[0,4]$"], false);
expect("x ∈ (2, +∞)", ["$(2, \\infty)$"], true);
expect("(2, ∞]", ["$(2, \\infty)$"], true);
expect("(-∞, -1) ∪ (2, +∞)", ["$(2,+\\infty)\\cup(-\\infty,-1)$"], true);
expect("(-∞, -1)", ["$(2,+\\infty)\\cup(-\\infty,-1)$"], false);
expect("ℝ", ["$\\mathbb{R}$"], true);
expect("R", ["$(-\\infty, +\\infty)$"], true);

// Points, systems, vectors
expect("D(1; 6)", ["D(1; 6)"], true);
expect("(1, 6)", ["$D(1,\\ 6)$"], true);
expect("(6, 1)", ["$D(1,\\ 6)$"], false);
expect("(x, y, z) = (1, 2, 3)", ["$(1, 2, 3)$"], true);
expect("x = 1, y = 2, z = 3", ["$(x,y,z)=(1,2,3)$"], true);
expect("(1, 2, 3)", ["$x=1;\\ y=2;\\ z=3$"], true);
expect("(2, 1, 3)", ["$(1, 2, 3)$"], false);
expect("2i + 3j", ["$\\vec{v}=2\\vec{i}+3\\vec{j}$"], true);
expect("v = 3j + 2i", ["$2\\vec{i}+3\\vec{j}$"], true);
expect("2i - 3j", ["$2\\vec{i}+3\\vec{j}$"], false);
expect("(2, 3)", ["$\\vec{v}=2\\vec{i}+3\\vec{j}$"], true);

// Lines in any form
const line = ["$y = 2x + 1$"];
expect("y = 2x + 1", line, true);
expect("2x - y + 1 = 0", line, true);
expect("-4x + 2y - 2 = 0", line, true);
expect("y - 1 = 2x", line, true);
expect("2x - y - 1 = 0", line, false);
expect("x - 2y + 3 = 0", ["$x - 2y + 3 = 0$"], true);
expect("y = x/2 + 3/2", ["$x - 2y + 3 = 0$"], true);
expect("x = -1", ["$x = -1$"], true);
expect("x + 1 = 0", ["$x = -1$"], true);
expect("y = 3", ["$y = 3$"], true);

// Polynomials in X
expect("X^2 - 2X + 4", ["$X^{2}-2X+4$"], true);
expect("x^2 - 2x + 4", ["$q = X^{2}-2X+4$"], true);
expect("q = X^2 + 4 - 2X", ["$X^{2}-2X+4$"], true);
expect("X^2 + 2X + 4", ["$X^{2}-2X+4$"], false);

// Teacher-side (strict) validation
const strictOk = ["$\\{1, 2\\}$", "$(-\\infty, 3]$", "$D(1; 6)$", "$2x - y + 1 = 0$", "∅", "$+\\infty$", "$4x + 3$", "$\\frac{x^{2}}{e} + C$", "$e^{x} - x \\ge 1$", "$y = x + 1$", "$-35$", "$\\frac{2}{45}$", "$3\\sqrt{3}$", "0,5", "1; 2", "AB = BC = 10", "$\\frac{\\pi}{2}$"];
const strictBad = ["15 c", "y = 2m + 1", "Igazold", "15 cm²", "Igazolva (AB = BC = 10)", "a = 8 cm, b = 12 cm", "Egyenlő szárú"];
for (const a of strictOk) if (!parseAnswer(a)) { failures++; console.log(`  ✗ elfogadandó tanári válasz: ${a}`); }
for (const a of strictBad) if (parseAnswer(a)) { failures++; console.log(`  ✗ elutasítandó tanári válasz: ${a}`); }

console.log(failures ? `\n${failures} hiba` : "OK – minden válaszellenőrzési eset helyes.");
process.exit(failures ? 1 : 0);
