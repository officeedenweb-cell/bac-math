/**
 * The first Képletkártya decks, made from the formula collections (Segédanyagok PDFs).
 * Loaded by scripts/seed-flashcards.ts as drafts, for the teacher to review.
 * Math is `$…$` LaTeX like everywhere else; tg/ctg are written as \operatorname{tg}.
 */

export interface SeedCard {
  front: string;
  back: string;
  note?: string;
}
export interface SeedDeck {
  title: string;
  category: string;
  order: number;
  description?: string;
  cards: SeedCard[];
}

const c = (front: string, back: string, note?: string): SeedCard => ({ front, back, ...(note ? { note } : {}) });
const ALG = "9–10. osztály: algebra";
const GEO = "Mértan és trigonometria";
const AN11 = "11. osztály: analízis";
const AN12 = "12. osztály: analízis";

export const DECKS: SeedDeck[] = [
  {
    title: "Számtani haladvány",
    category: ALG,
    order: 10,
    cards: [
      c("Számtani haladvány: rekurzív megadás", String.raw`$a_n = a_{n-1} + r$`, "$r$ a különbség (ráció)."),
      c("Számtani haladvány: az általános tag (n-edik tag)", String.raw`$a_n = a_1 + (n-1)\cdot r$`),
      c("Számtani haladvány: számtani közép tulajdonság", String.raw`$a_n = \frac{a_{n-1} + a_{n+1}}{2}$`, String.raw`$n \ge 2$`),
      c("Számtani haladvány: az első $n$ tag összege ($a_n$-nel)", String.raw`$S_n = \frac{n\,(a_1 + a_n)}{2}$`),
      c("Számtani haladvány: az első $n$ tag összege ($r$-rel)", String.raw`$S_n = \frac{n\,[2a_1 + (n-1)\,r]}{2}$`, "Ha az utolsó tag nem ismert."),
    ],
  },
  {
    title: "Mértani haladvány",
    category: ALG,
    order: 20,
    cards: [
      c("Mértani haladvány: rekurzív megadás", String.raw`$b_{n+1} = b_n \cdot q$`, String.raw`$q \ne 0$ a hányados (kvóciens).`),
      c("Mértani haladvány: az általános tag", String.raw`$b_n = b_1 \cdot q^{\,n-1}$`),
      c("Mértani haladvány: mértani közép tulajdonság", String.raw`$b_n^2 = b_{n-1} \cdot b_{n+1}$`, String.raw`$n \ge 2$; pozitív tagokra $b_n = \sqrt{b_{n-1}\, b_{n+1}}$.`),
      c(String.raw`Mértani haladvány: az első $n$ tag összege, ha $q \ne 1$`, String.raw`$S_n = b_1 \cdot \frac{q^n - 1}{q - 1}$`),
      c("Mértani haladvány: az első $n$ tag összege, ha $q = 1$", String.raw`$S_n = n \cdot b_1$`),
      c("Ha $a, b, c$ mértani haladványt alkot, akkor…", String.raw`$b^2 = a \cdot c$`),
    ],
  },
  {
    title: "Hatványok és gyökök",
    category: ALG,
    order: 30,
    cards: [
      c("Negatív egész kitevőjű hatvány", String.raw`$a^{-n} = \frac{1}{a^n}$`, String.raw`$a \ne 0$`),
      c("Törtkitevőjű hatvány", String.raw`$a^{\frac{m}{n}} = \sqrt[n]{a^m}$`, String.raw`$a > 0,\ n \ge 2$`),
      c("Azonos alapú hatványok szorzása", String.raw`$a^x \cdot a^y = a^{x+y}$`),
      c("Azonos alapú hatványok osztása", String.raw`$\frac{a^x}{a^y} = a^{x-y}$`, String.raw`$a \ne 0$`),
      c("Hatvány hatványozása", String.raw`$(a^x)^y = a^{x \cdot y}$`),
      c("Szorzat hatványozása", String.raw`$(a \cdot b)^x = a^x \cdot b^x$`),
      c("Tört hatványozása", String.raw`$\left(\frac{a}{b}\right)^x = \frac{a^x}{b^x}$`, String.raw`$b \ne 0$`),
      c("Páros kitevőjű hatvány gyöke", String.raw`$\sqrt[2k]{a^{2k}} = |a|$, speciálisan $\sqrt{a^2} = |a|$`, "Páros kitevőnél mindig abszolút érték marad!"),
      c("Szorzat gyöke", String.raw`$\sqrt[n]{a \cdot b} = \sqrt[n]{a} \cdot \sqrt[n]{b}$`, String.raw`$a, b \ge 0$`),
      c("Tört gyöke", String.raw`$\sqrt[n]{\frac{a}{b}} = \frac{\sqrt[n]{a}}{\sqrt[n]{b}}$`, String.raw`$a \ge 0,\ b > 0$`),
      c("Gyök gyöke", String.raw`$\sqrt[m]{\sqrt[n]{a}} = \sqrt[m \cdot n]{a}$`),
      c("Gyöktelenítés: kéttagú négyzetgyökös nevező", String.raw`$\frac{A}{\sqrt{a} + \sqrt{b}} = \frac{A(\sqrt{a} - \sqrt{b})}{a - b}$`, "Bővítés a nevező konjugáltjával."),
      c("Exponenciális egyenlőtlenség, ha $0 < a < 1$", String.raw`$a^x < a^y \iff x > y$`, "A relációs jel megfordul!"),
      c("Irracionális egyenlet (páros gyök): $\\sqrt[2k]{f(x)} = g(x)$", String.raw`$g(x) \ge 0$ és $f(x) = g(x)^{2k}$`, "A gyököket mindig ellenőrizni kell."),
    ],
  },
  {
    title: "Logaritmusok",
    category: ALG,
    order: 40,
    cards: [
      c("A logaritmus definíciója", String.raw`$\log_a x = y \iff a^y = x$`, String.raw`$a > 0,\ a \ne 1,\ x > 0$`),
      c(String.raw`Alapvető azonosságok: $\log_a 1$, $\log_a a$, $a^{\log_a x}$`, String.raw`$\log_a 1 = 0,\quad \log_a a = 1,\quad a^{\log_a x} = x$`),
      c("Szorzat logaritmusa", String.raw`$\log_a (x \cdot y) = \log_a x + \log_a y$`, String.raw`$x, y > 0$`),
      c("Hányados logaritmusa", String.raw`$\log_a \frac{x}{y} = \log_a x - \log_a y$`, String.raw`$x, y > 0$`),
      c("Hatvány logaritmusa", String.raw`$\log_a x^k = k \cdot \log_a x$`, String.raw`$x > 0$`),
      c("Gyök logaritmusa", String.raw`$\log_a \sqrt[n]{x} = \frac{1}{n} \log_a x$`),
      c("Áttérés más alapra (alapcsere)", String.raw`$\log_a x = \frac{\log_b x}{\log_b a}$`, String.raw`$a, b > 0;\ a, b \ne 1$`),
      c("Alap és argumentum felcserélése", String.raw`$\log_a b = \frac{1}{\log_b a}$`),
      c(String.raw`Mit jelent $\lg x$ és $\ln x$?`, String.raw`$\lg x = \log_{10} x,\quad \ln x = \log_e x$`, String.raw`$e \approx 2{,}718$`),
      c("Logaritmikus egyenlőtlenség, ha $0 < a < 1$", String.raw`$\log_a x < \log_a y \iff x > y$`, "A relációs jel megfordul! Előbb mindig a létezési feltételeket írd fel."),
    ],
  },
  {
    title: "Komplex számok",
    category: ALG,
    order: 50,
    cards: [
      c("A komplex szám algebrai alakja", String.raw`$z = a + bi,\quad a, b \in \mathbb{R},\quad i^2 = -1$`),
      c("Az $i$ hatványai", String.raw`$i^{4k} = 1,\ i^{4k+1} = i,\ i^{4k+2} = -1,\ i^{4k+3} = -i$`),
      c("Két komplex szám szorzata", String.raw`$(a + bi)(c + di) = (ac - bd) + (ad + bc)\,i$`),
      c(String.raw`A konjugált és a $z \cdot \bar z$ szorzat`, String.raw`$\bar z = a - bi,\quad z \cdot \bar z = a^2 + b^2$`),
      c("Osztás algebrai alakban", String.raw`$\frac{a + bi}{c + di} = \frac{(a + bi)(c - di)}{c^2 + d^2}$`, "Bővítés a nevező konjugáltjával."),
      c("A modulus definíciója", String.raw`$|z| = |a + bi| = \sqrt{a^2 + b^2}$`),
      c("Modulus és konjugált kapcsolata", String.raw`$|z|^2 = z \cdot \bar z$`),
      c("Szorzat modulusa", String.raw`$|z_1 \cdot z_2| = |z_1| \cdot |z_2|$`),
      c(String.raw`Másodfokú egyenlet gyökei $\mathbb{C}$-ben, ha $\Delta < 0$`, String.raw`$z_{1,2} = \frac{-b \pm i\sqrt{-\Delta}}{2a}$`, "A két gyök egymás konjugáltja."),
      c("Trigonometriai alak", String.raw`$z = r(\cos\varphi + i \sin\varphi),\quad r = |z|$`),
      c("De Moivre-képlet", String.raw`$z^n = r^n(\cos n\varphi + i \sin n\varphi)$`),
      c(String.raw`A harmadrendű egységgyök $\omega$ tulajdonságai`, String.raw`$\omega^3 = 1,\quad 1 + \omega + \omega^2 = 0$`, String.raw`$\omega = -\frac{1}{2} + \frac{\sqrt{3}}{2}\,i$`),
    ],
  },
  {
    title: "Elsőfokú függvények",
    category: ALG,
    order: 60,
    cards: [
      c("Az elsőfokú függvény alakja", String.raw`$f : \mathbb{R} \to \mathbb{R},\ f(x) = ax + b$`, String.raw`$a \ne 0$`),
      c("Az elsőfokú függvény zérushelye", String.raw`$x = -\frac{b}{a}$`),
      c("Tengelymetszetek", String.raw`$G_f \cap Ox = \left(-\frac{b}{a},\ 0\right),\quad G_f \cap Oy = (0,\ b)$`),
      c("Mikor növekvő / csökkenő az $f(x) = ax + b$?", String.raw`$a > 0$: szigorúan növekvő; $a < 0$: szigorúan csökkenő`),
      c("Az elsőfokú függvény inverze", String.raw`$f^{-1}(x) = \frac{x - b}{a}$`),
      c("Két ponton átmenő egyenes meredeksége", String.raw`$m_{AB} = \frac{y_B - y_A}{x_B - x_A}$`),
      c("Párhuzamossági feltétel", String.raw`$G_f \parallel G_g \iff a_1 = a_2$`, String.raw`ha $b_1 \ne b_2$`),
      c("Merőlegességi feltétel", String.raw`$G_f \perp G_g \iff a_1 \cdot a_2 = -1$`),
      c("Mikor van egy pont a grafikonon?", String.raw`$A(x_0, y_0) \in G_f \iff f(x_0) = y_0$`),
    ],
  },
  {
    title: "Másodfokú függvény",
    category: ALG,
    order: 70,
    cards: [
      c("A diszkrimináns", String.raw`$\Delta = b^2 - 4ac$`),
      c("A másodfokú egyenlet megoldóképlete", String.raw`$x_{1,2} = \frac{-b \pm \sqrt{\Delta}}{2a}$`, String.raw`$\Delta > 0$: két gyök; $\Delta = 0$: kettős gyök; $\Delta < 0$: nincs valós gyök.`),
      c("Szorzattá bontott alak", String.raw`$ax^2 + bx + c = a(x - x_1)(x - x_2)$`),
      c("Viète-formulák", String.raw`$x_1 + x_2 = -\frac{b}{a},\quad x_1 \cdot x_2 = \frac{c}{a}$`),
      c("A gyökök négyzetösszege", String.raw`$x_1^2 + x_2^2 = S^2 - 2P$`, String.raw`$S = x_1 + x_2,\ P = x_1 x_2$`),
      c("A parabola csúcspontja", String.raw`$V\left(-\frac{b}{2a},\ -\frac{\Delta}{4a}\right)$`),
      c("Az értékkészlet, ha $a > 0$", String.raw`$\operatorname{Im} f = \left[-\frac{\Delta}{4a},\ +\infty\right)$`),
      c("Mikor pozitív minden $x$-re az $ax^2 + bx + c$?", String.raw`$a > 0$ és $\Delta < 0$`),
      c(String.raw`A parabola és az $Ox$ tengely, ha $\Delta = 0$`, "A parabola érinti az $Ox$ tengelyt (a csúcspontban)."),
    ],
  },
  {
    title: "Függvények összetétele",
    category: ALG,
    order: 80,
    cards: [
      c(String.raw`Az összetett függvény $(g \circ f)(x)$`, String.raw`$(g \circ f)(x) = g(f(x))$`, "Előbb az $f$, aztán a $g$ hat."),
      c(String.raw`Mikor létezik $g \circ f$?`, String.raw`$\operatorname{Im} f \subseteq D_g$`),
      c("Felcserélhető-e az összetétel sorrendje?", String.raw`Általában nem: $f \circ g \ne g \circ f$`),
      c("Az összetett függvény inverze", String.raw`$(g \circ f)^{-1} = f^{-1} \circ g^{-1}$`, "A sorrend megfordul!"),
      c("Függvény és inverzének összetétele", String.raw`$(f^{-1} \circ f)(x) = x$`),
      c("Láncszabály (összetett függvény deriváltja)", String.raw`$(g \circ f)'(x) = g'(f(x)) \cdot f'(x)$`),
      c("Monotonitás: az egyik növekvő, a másik csökkenő", String.raw`$g \circ f$ szigorúan csökkenő`),
    ],
  },
  {
    title: "Valószínűségszámítás",
    category: ALG,
    order: 90,
    cards: [
      c("A klasszikus valószínűség", String.raw`$P(A) = \frac{\text{kedvező esetek száma}}{\text{összes lehetséges eset száma}}$`),
      c("A valószínűség határai", String.raw`$0 \le P(A) \le 1$`),
      c("Az ellentett esemény valószínűsége", String.raw`$P(\bar A) = 1 - P(A)$`),
      c("Két esemény uniója (általános eset)", String.raw`$P(A \cup B) = P(A) + P(B) - P(A \cap B)$`),
      c("Feltételes valószínűség", String.raw`$P(A \mid B) = \frac{P(A \cap B)}{P(B)}$`, String.raw`$P(B) > 0$`),
      c("Független események metszete", String.raw`$P(A \cap B) = P(A) \cdot P(B)$`),
    ],
  },
  {
    title: "Analitikus geometria",
    category: GEO,
    order: 100,
    cards: [
      c("Két pont távolsága", String.raw`$AB = \sqrt{(x_B - x_A)^2 + (y_B - y_A)^2}$`),
      c("Szakasz felezőpontja", String.raw`$M\left(\frac{x_A + x_B}{2},\ \frac{y_A + y_B}{2}\right)$`),
      c("Két vektor merőlegessége", String.raw`$\vec v_1 \perp \vec v_2 \iff x_1 x_2 + y_1 y_2 = 0$`),
      c("Két vektor párhuzamossága", String.raw`$\vec v_1 \parallel \vec v_2 \iff \frac{x_1}{x_2} = \frac{y_1}{y_2}$`),
      c("Adott ponton átmenő, $m$ meredekségű egyenes", String.raw`$y - y_A = m(x - x_A)$`),
      c("Két ponton átmenő egyenes egyenlete", String.raw`$\frac{y - y_A}{y_B - y_A} = \frac{x - x_A}{x_B - x_A}$`),
      c("Az $ax + by + c = 0$ egyenes meredeksége", String.raw`$m = -\frac{a}{b}$`, String.raw`$b \ne 0$`),
      c("Pont távolsága egyenestől", String.raw`$d(P, d) = \frac{|a x_P + b y_P + c|}{\sqrt{a^2 + b^2}}$`),
      c("Három pont kollinearitása (determinánssal)", String.raw`$\begin{vmatrix} x_A & y_A & 1 \\ x_B & y_B & 1 \\ x_C & y_C & 1 \end{vmatrix} = 0$`),
      c("Háromszög területe determinánssal", String.raw`$T_{ABC} = \frac{1}{2}\,|\Delta|$`, "$\\Delta$ a csúcsok koordinátáiból képzett 3×3-as determináns."),
      c("A háromszög súlypontja", String.raw`$G\left(\frac{x_A + x_B + x_C}{3},\ \frac{y_A + y_B + y_C}{3}\right)$`),
    ],
  },
  {
    title: "Háromszögek",
    category: GEO,
    order: 110,
    cards: [
      c("Szinusztétel", String.raw`$\frac{a}{\sin A} = \frac{b}{\sin B} = \frac{c}{\sin C} = 2R$`, "$R$ a köré írt kör sugara."),
      c("Koszinusztétel ($a^2$-re)", String.raw`$a^2 = b^2 + c^2 - 2bc \cos A$`),
      c("Szög koszinusza a három oldalból", String.raw`$\cos C = \frac{a^2 + b^2 - c^2}{2ab}$`),
      c("Háromszög területe: oldal és magasság", String.raw`$T = \frac{a \cdot h_a}{2}$`),
      c("Háromszög területe: két oldal és a közbezárt szög", String.raw`$T = \frac{a \cdot b \cdot \sin C}{2}$`),
      c("Heron-képlet", String.raw`$T = \sqrt{p(p - a)(p - b)(p - c)}$`, String.raw`$p = \frac{a + b + c}{2}$ a félkerület.`),
      c("Terület a köré írt kör sugarával", String.raw`$T = \frac{abc}{4R}$`),
      c("Terület a beírt kör sugarával", String.raw`$T = r \cdot p$`),
      c("Egyenlő oldalú háromszög területe", String.raw`$T = \frac{a^2\sqrt{3}}{4}$`),
      c("Derékszögű háromszög köré írt körének sugara", String.raw`$R = \frac{c}{2}$`, "$c$ az átfogó."),
      c("Derékszögű háromszög beírt körének sugara", String.raw`$r = \frac{a + b - c}{2}$`, "$c$ az átfogó."),
    ],
  },
  {
    title: "Nevezetes trigonometriai értékek",
    category: GEO,
    order: 120,
    cards: [
      c(String.raw`$\sin 30^\circ$, $\cos 30^\circ$, $\operatorname{tg} 30^\circ$`, String.raw`$\frac{1}{2},\quad \frac{\sqrt{3}}{2},\quad \frac{\sqrt{3}}{3}$`),
      c(String.raw`$\sin 45^\circ$, $\cos 45^\circ$, $\operatorname{tg} 45^\circ$`, String.raw`$\frac{\sqrt{2}}{2},\quad \frac{\sqrt{2}}{2},\quad 1$`),
      c(String.raw`$\sin 60^\circ$, $\cos 60^\circ$, $\operatorname{tg} 60^\circ$`, String.raw`$\frac{\sqrt{3}}{2},\quad \frac{1}{2},\quad \sqrt{3}$`),
      c(String.raw`$\sin 90^\circ$, $\cos 90^\circ$`, String.raw`$1,\quad 0$`, String.raw`$\operatorname{tg} 90^\circ$ nincs értelmezve.`),
      c(String.raw`$\sin 180^\circ$, $\cos 180^\circ$`, String.raw`$0,\quad -1$`),
      c(String.raw`$\sin 270^\circ$, $\cos 270^\circ$`, String.raw`$-1,\quad 0$`),
      c("Hány radián a $30^\\circ$, $45^\\circ$, $60^\\circ$, $90^\\circ$?", String.raw`$\frac{\pi}{6},\quad \frac{\pi}{4},\quad \frac{\pi}{3},\quad \frac{\pi}{2}$`),
      c("Megjegyzési szabály: $\\sin 0^\\circ, 30^\\circ, 45^\\circ, 60^\\circ, 90^\\circ$", String.raw`$\frac{\sqrt{0}}{2},\ \frac{\sqrt{1}}{2},\ \frac{\sqrt{2}}{2},\ \frac{\sqrt{3}}{2},\ \frac{\sqrt{4}}{2}$`),
    ],
  },
  {
    title: "Trigonometriai képletek",
    category: GEO,
    order: 130,
    cards: [
      c("Trigonometriai alapösszefüggés", String.raw`$\sin^2 x + \cos^2 x = 1$`),
      c("A tangens és a kotangens definíciója", String.raw`$\operatorname{tg} x = \frac{\sin x}{\cos x},\quad \operatorname{ctg} x = \frac{\cos x}{\sin x}$`),
      c("$1 + \\operatorname{tg}^2 x$", String.raw`$1 + \operatorname{tg}^2 x = \frac{1}{\cos^2 x}$`),
      c("Negatív szög: $\\sin(-x)$, $\\cos(-x)$", String.raw`$\sin(-x) = -\sin x,\quad \cos(-x) = \cos x$`),
      c("Pótszögek: $\\sin\\left(\\frac{\\pi}{2} - x\\right)$, $\\cos\\left(\\frac{\\pi}{2} - x\\right)$", String.raw`$\cos x,\quad \sin x$`),
      c("Kiegészítő szögek: $\\sin(\\pi - x)$, $\\cos(\\pi - x)$", String.raw`$\sin x,\quad -\cos x$`),
      c("$\\sin(x + y)$", String.raw`$\sin x \cos y + \cos x \sin y$`),
      c("$\\cos(x + y)$", String.raw`$\cos x \cos y - \sin x \sin y$`),
      c("$\\operatorname{tg}(x + y)$", String.raw`$\frac{\operatorname{tg} x + \operatorname{tg} y}{1 - \operatorname{tg} x \operatorname{tg} y}$`),
      c("$\\sin 2x$", String.raw`$2 \sin x \cos x$`),
      c("$\\cos 2x$ (három alakban)", String.raw`$\cos^2 x - \sin^2 x = 2\cos^2 x - 1 = 1 - 2\sin^2 x$`),
      c("Fokszámcsökkentő képletek: $\\sin^2 x$ és $\\cos^2 x$", String.raw`$\sin^2 x = \frac{1 - \cos 2x}{2},\quad \cos^2 x = \frac{1 + \cos 2x}{2}$`),
      c("$\\sin x + \\sin y$", String.raw`$2 \sin\frac{x + y}{2} \cos\frac{x - y}{2}$`),
      c("$\\cos x + \\cos y$", String.raw`$2 \cos\frac{x + y}{2} \cos\frac{x - y}{2}$`),
      c("A $\\sin x = a$ egyenlet általános megoldása", String.raw`$x = (-1)^k \arcsin a + k\pi,\quad k \in \mathbb{Z}$`, String.raw`$a \in [-1, 1]$`),
      c("A $\\cos x = a$ egyenlet általános megoldása", String.raw`$x = \pm \arccos a + 2k\pi,\quad k \in \mathbb{Z}$`, String.raw`$a \in [-1, 1]$`),
      c("A $\\operatorname{tg} x = a$ egyenlet általános megoldása", String.raw`$x = \operatorname{arctg} a + k\pi,\quad k \in \mathbb{Z}$`),
      c("Az $\\arcsin$ és az $\\arccos$ értékkészlete", String.raw`$\arcsin : [-1, 1] \to \left[-\frac{\pi}{2}, \frac{\pi}{2}\right],\quad \arccos : [-1, 1] \to [0, \pi]$`),
    ],
  },
  {
    title: "Deriválási szabályok",
    category: AN11,
    order: 140,
    cards: [
      c("$(x^n)'$", String.raw`$n \cdot x^{n-1}$`),
      c("$(\\sqrt{x})'$", String.raw`$\frac{1}{2\sqrt{x}}$`),
      c("$\\left(\\frac{1}{x}\\right)'$", String.raw`$-\frac{1}{x^2}$`),
      c("$(e^x)'$ és $(a^x)'$", String.raw`$e^x,\quad a^x \ln a$`),
      c("$(\\ln x)'$ és $(\\log_a x)'$", String.raw`$\frac{1}{x},\quad \frac{1}{x \ln a}$`),
      c("$(\\sin x)'$ és $(\\cos x)'$", String.raw`$\cos x,\quad -\sin x$`),
      c("$(\\operatorname{tg} x)'$ és $(\\operatorname{ctg} x)'$", String.raw`$\frac{1}{\cos^2 x},\quad -\frac{1}{\sin^2 x}$`),
      c("$(\\arcsin x)'$ és $(\\arccos x)'$", String.raw`$\frac{1}{\sqrt{1 - x^2}},\quad -\frac{1}{\sqrt{1 - x^2}}$`),
      c("$(\\operatorname{arctg} x)'$", String.raw`$\frac{1}{x^2 + 1}$`),
      c("Szorzat deriváltja", String.raw`$(f \cdot g)' = f' \cdot g + f \cdot g'$`),
      c("Hányados deriváltja", String.raw`$\left(\frac{f}{g}\right)' = \frac{f' \cdot g - f \cdot g'}{g^2}$`),
      c("Összetett függvény deriváltja", String.raw`$(f(u))' = f'(u) \cdot u'$`),
      c("$\\left(\\sqrt{x^2 + a^2}\\right)'$", String.raw`$\frac{x}{\sqrt{x^2 + a^2}}$`),
    ],
  },
  {
    title: "Integrálok",
    category: AN12,
    order: 150,
    cards: [
      c("$\\int x^n\\,dx$", String.raw`$\frac{x^{n+1}}{n + 1} + C$`, String.raw`$n \ne -1$`),
      c("$\\int \\frac{1}{x}\\,dx$", String.raw`$\ln|x| + C$`),
      c("$\\int e^x\\,dx$ és $\\int a^x\\,dx$", String.raw`$e^x + C,\quad \frac{a^x}{\ln a} + C$`),
      c("$\\int \\sin x\\,dx$ és $\\int \\cos x\\,dx$", String.raw`$-\cos x + C,\quad \sin x + C$`),
      c("$\\int \\frac{1}{\\cos^2 x}\\,dx$ és $\\int \\frac{1}{\\sin^2 x}\\,dx$", String.raw`$\operatorname{tg} x + C,\quad -\operatorname{ctg} x + C$`),
      c("$\\int \\frac{1}{x^2 + a^2}\\,dx$", String.raw`$\frac{1}{a} \operatorname{arctg} \frac{x}{a} + C$`),
      c("$\\int \\frac{1}{x^2 - a^2}\\,dx$", String.raw`$\frac{1}{2a} \ln\left|\frac{x - a}{x + a}\right| + C$`),
      c("$\\int \\frac{1}{\\sqrt{a^2 - x^2}}\\,dx$", String.raw`$\arcsin \frac{x}{a} + C$`),
      c("$\\int \\frac{1}{\\sqrt{x^2 + a^2}}\\,dx$", String.raw`$\ln\left(x + \sqrt{x^2 + a^2}\right) + C$`),
      c("$\\int \\operatorname{tg} x\\,dx$", String.raw`$-\ln|\cos x| + C$`),
      c("Leibniz–Newton-formula", String.raw`$\int_a^b f(x)\,dx = F(b) - F(a)$`),
      c("Parciális integrálás", String.raw`$\int f \cdot g'\,dx = f \cdot g - \int f' \cdot g\,dx$`),
      c("Helyettesítéses integrálás", String.raw`$\int_a^b f(\varphi(x))\,\varphi'(x)\,dx = \int_{\varphi(a)}^{\varphi(b)} f(t)\,dt$`),
    ],
  },
];
