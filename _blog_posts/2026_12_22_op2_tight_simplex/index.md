---
title: "One more! An explicit 27-point tight simplex in $\\mathbb{OP}^2$"
date: "2026/12/22"
emoji: "<p style='font-size: 1.5rem; padding:0;margin:0;'>$\\mathbb{OP}^2$</p>"
summary:
    27 equiangular points in the octonionic projective plane $\mathbb{OP}^2$, built from one seed and the qutrit Pauli operators, checked in exact arithmetic.

share_title: "One more! An explicit 27-point tight simplex in 𝕆ℙ²"
share_description: "27 equiangular points in the octonionic projective plane 𝕆ℙ², built from one seed and the qutrit Pauli operators, checked in exact arithmetic."
share_image: /blog/2026_12_22_op2_tight_simplex/op2_view3_cube.png
share_image_width: 2037
share_image_height: 1471
post_published: true
---

In the previous two posts I wrote down explicit maximal sets of equiangular lines in the quaternionic
projective spaces $\mathbb{HP}^2$ ([post](/blog/2026_12_18_hp2_tight_simplex/)) and $\mathbb{HP}^3$
([post](/blog/2026_12_21_hp3_tight_simplex/)). I have been stuck on $\mathbb{HP}^4$ and larger, so I
turned to the octonions instead (thanks [Ayo](https://www.low-dim.top/) for the suggestion): the *octonionic* projective plane $\mathbb{OP}^2$, also called the Cayley
plane.

Cohn, Kumar, and Minton proved that a maximal configuration of 27 equiangular points exists there, using a
computer-assisted argument [1]. This post gives one
explicit example, checked in exact arithmetic. It turns out to be a qutrit Pauli construction: a single
seed, moved around by a clock operator and a shift operator, plus one extra phase that only the octonions
provide.

*A note on format.* I have been contemplating whether these really should all be separate posts. It's hard
to say. On the one hand, I want to document the timeline of my thinking on this project, and to provide some
protection against the era of fast proof-slop generation. On the other hand, it feels a bit excessive, and
merging them into one post seems useful. For now, I'll keep them separate for the sake of having a clear
timeline.

<style>
.hp2-table-wrap { overflow-x: auto; margin: 1.6em auto; }
.hp2-table { border-collapse: separate; border-spacing: 0; margin: 0 auto; font-size: 0.95em;
  border: 1px solid var(--c-elem-bg-pop, #ccc); border-radius: 14px; overflow: hidden; }
.hp2-table th, .hp2-table td { padding: 0.65em 1.1em; text-align: left; vertical-align: middle; }
.hp2-table thead th { background: var(--c-elem-bg-dull, #f6f6f6); font-weight: 600;
  border-bottom: 2px solid var(--c-less-pop, #f77); }
.hp2-table tbody td { border-top: 1px dashed var(--c-elem-bg-pop, #ccc); transition: background 0.15s; }
.hp2-table tbody tr:first-child td { border-top: none; }
.hp2-table tbody tr:hover td { background: var(--c-elem-bg-dull, #f6f6f6); }
.hp2-table .label { color: var(--c-font-muted, #666); font-weight: 600; }
.hp2-table .num { text-align: center; }
</style>

## 1. The question

In every case so far, a point is described by its projector $P=vv^\ast$. Two points have *overlap*
$\operatorname{tr}(PQ)=\vert\langle v,w\rangle\vert^2$, and a set of points is equiangular if all overlaps
are equal. The number of equiangular points is at most the real dimension of the space of Hermitian
matrices. When that bound is reached, the overlap is forced, and the projectors sum to a multiple of the
identity:

<div class="hp2-table-wrap">
<table class="hp2-table">
<thead>
<tr><th>Space</th><th class="num">Max. points</th><th class="num">Overlap</th><th>Explicit example</th></tr>
</thead>
<tbody>
<tr><td>$\mathbb{CP}^{2}$ (qutrit SIC)</td><td class="num">$9$</td><td class="num">$1/4$</td><td>classical (Hesse configuration)</td></tr>
<tr><td>$\mathbb{HP}^2$</td><td class="num">$15$</td><td class="num">$2/7$</td><td><a href="/blog/2026_12_18_hp2_tight_simplex/">first post</a></td></tr>
<tr><td>$\mathbb{HP}^3$</td><td class="num">$28$</td><td class="num">$2/9$</td><td><a href="/blog/2026_12_21_hp3_tight_simplex/">second post</a></td></tr>
<tr><td>$\mathbb{OP}^2$</td><td class="num">$27$</td><td class="num">$4/13$</td><td><b>this post</b></td></tr>
</tbody>
</table>
</div>

Such a maximal configuration is called a *tight simplex*. For $\mathbb{OP}^2$, Cohn, Kumar, and Minton
proved existence and showed that, after removing symmetries, the tight simplices form a 56-dimensional
family [1, Theorem 5.9]. Their proof does not give coordinates.

The octonions need some care, so the next two sections set things up from scratch.

## 2. Octonions

**Definition.** An octonion is a pair of quaternions, written $o=a+b\,\ell$ with $a,b\in\mathbb H$, and

$$(a+b\,\ell)(c+d\,\ell)=(ac-\bar d\,b)+(da+b\,\bar c)\,\ell .$$

This is the same "doubling" rule that builds the quaternions out of pairs of complex numbers
($q=z+wj$, as in the earlier posts). In particular $\ell^2=-1$. The conjugate is
$\overline{a+b\ell}=\bar a-b\ell$, and the norm $\vert o\vert^2=\vert a\vert^2+\vert b\vert^2$ is
multiplicative: $\vert o_1o_2\vert=\vert o_1\vert\,\vert o_2\vert$.

Writing $a=z_1+w_1j$ and $b=z_2+w_2j$, an octonion is just four complex numbers
$(z_1,w_1,z_2,w_2)$, or eight real numbers $o_0,\dots,o_7$. I'll call the four complex numbers the
*dials* of the octonion.

**The catch.** Octonion multiplication is not associative. For example $(ij)\ell=-\,i(j\ell)$. Two facts
keep this manageable:

- any product that involves only *one* general octonion, together with complex numbers, does not depend on
  the bracketing;
- consequently, "a vector $v$ and its projector $vv^\ast$" no longer works well, and we describe points by
  projector-like matrices directly.

## 3. Points of $\mathbb{OP}^2$

Let $J$ be the set of $3\times3$ Hermitian octonion matrices

$$X=\begin{pmatrix}\xi_1 & x_3 & \bar x_2\\ \bar x_3 & \xi_2 & x_1\\ x_2 & \bar x_1 & \xi_3\end{pmatrix},
\qquad \xi_k\in\mathbb R,\ x_k\in\mathbb O .$$

This is a real vector space of dimension $3+3\cdot8=27$. Ordinary matrix multiplication is badly behaved
here, so I'll use the symmetrised product

$$X\circ Y=\tfrac12(XY+YX).$$

- A **point** is a $P\in J$ with $P\circ P=P$ and $\operatorname{tr}P=1$.
- The **overlap** of two points is $\operatorname{tr}(P\circ Q)$.

Over $\mathbb C$ or $\mathbb H$ this is exactly the usual setup: $P=vv^\ast$ satisfies $P\circ P=P^2=P$,
and $\operatorname{tr}(P\circ Q)=\vert\langle v,w\rangle\vert^2$.

The argument from the $\mathbb{HP}^2$ post goes through unchanged with $27$ in place of $15$: at most $27$
points can be equiangular, and if there are $27$, then every overlap equals

$$\frac{N-3}{3(N-1)}=\frac{24}{78}=\frac4{13},\qquad\text{and}\qquad \sum_aP_a=9I .$$

## 4. Octonions as qutrits

For this construction, we will split each octonion into a complex part and a complex 3-vector:

$$c=z_1=o_0+io_1,\qquad u=(w_1,\ z_2,\ \bar w_2)=(o_2+io_3,\ o_4+io_5,\ o_6-io_7).$$

The conjugate on the last entry is there so that multiplying the octonion on the left by $i$ multiplies
$c$ and all three entries of $u$ by $i$. So an octonion is "a complex number plus a vector in $\mathbb C^3$".

Applied to a whole matrix $X\in J$, this gives a pair $(\rho,\Psi)$:

- $\rho$: the $3\times3$ Hermitian complex matrix made of the diagonal and the complex parts of the
  entries. This is a qutrit observable.
- $\Psi$: the $3\times3$ arbitrary complex matrix whose $k$-th column is the $u$-part of $x_k$. You can
  think of it as an operator on a qutrit, or as a two-qutrit state.

The dimensions match: $27=9+18$. The overlap is easy in these coordinates:

$$\operatorname{tr}(X\circ Y)=\operatorname{tr}(\rho_X\rho_Y)+2\operatorname{Re}\operatorname{tr}(\Psi_X^\dagger\Psi_Y).$$

The product $X\circ Y$ itself is *not* simple: it mixes $\rho$ and $\Psi$ through octonion
multiplication. This is the only place where the octonions really enter.

To see how, here is octonion multiplication in the new coordinates. If $o=(c,u)$ and $o'=(d,v)$, then

$$(c,u)\,(d,v)=\Bigl(cd-\textstyle\sum_k u_k\bar v_k,\ \ c\,v+\bar d\,u+\overline{u\times v}\Bigr),$$

where $u\times v$ is the usual cross product in $\mathbb C^3$. The terms $cd$, $cv$ and $\bar du$ are
ordinary complex arithmetic. The two new ingredients both combine two $u$-parts: the sum
$\sum_ku_k\bar v_k$ turns them into a complex part, and the cross product turns them into a third $u$-part.
While mixing $\rho$ and $\Psi$ shows up in the full product $X\circ Y$, the overlap depends on their
contributions separately.

**Moves.** A *move* is an invertible linear map $g:J\to J$ that respects the product,
$g(X\circ Y)=g(X)\circ g(Y)$. Moves send points to points and preserve overlaps. Because octonion
multiplication is not associative, moves are not simply "conjugate by a unitary matrix". But two families of
moves are easy to write down. Let $A$ and $M$ be $3\times3$ unitary matrices with determinant $1$:

- $\varphi(A):X\mapsto AXA^\dagger$, reading the complex entries of $A$ as octonions with only a complex
  part. By the first fact in section 2, this is unambiguous.
- $\psi(M)$: in every entry of $X$, keep the complex part $c$ and replace $u$ by $Mu$.

Both are classical examples of symmetries of $J$ [2]. The appendix checks that the three moves I'll use
respect $\circ$. In the qutrit picture both families are just matrix multiplication:

$$\varphi(A)\,\psi(M):\qquad \rho\mapsto A\rho A^\dagger,\qquad \Psi\mapsto M\Psi A^\dagger.$$

## 5. The result {#result}

Let $\omega=(-1+i\sqrt3)/2$. The qutrit **shift** $X$ and **clock** $Z$ are

$$X\vert k\rangle=\vert k+1\rangle,\qquad Z=\operatorname{diag}(1,\omega,\omega^2),\qquad ZX=\omega XZ,$$

and the nine qutrit Paulis are $D_{pq}=X^pZ^q$ for $p,q\in\lbrace 0,1,2\rbrace$. The construction uses three moves:

$$\tau=\psi(\omega I),\qquad a=\varphi(X)\,\psi(X),\qquad b=\varphi(Z)\,\psi(Z).$$

Each has order 3, and they commute. Combining them, $g=\tau^r a^p b^q$ acts as

$$\rho\mapsto D_{pq}\,\rho\,D_{pq}^\dagger,\qquad \Psi\mapsto \omega^r\,D_{pq}\,\Psi\,D_{pq}^\dagger.$$

So $a$ and $b$ apply the qutrit Pauli group to both halves at once, and $\tau$ is an extra phase that only
sees $\Psi$. Together they give $3\cdot3\cdot3=27$ moves.

**Theorem.** Let $P$ be the seed in [section 7](#7-the-seed). Then the 27 points

$$P_{rpq}=\tau^r a^p b^q(P),\qquad (r,p,q)\in\lbrace 0,1,2\rbrace^3,$$

are distinct, every pair has overlap $\operatorname{tr}(P\circ Q)=4/13$, and their sum is $9I$. They form a
tight simplex in $\mathbb{OP}^2$.

<figure markdown="1">
   <img src="op2_view3_cube.png" class='large' alt="The 27 points of the OP^2 tight simplex arranged as a 3x3x3 cube, one axis per move">
   <figcaption><b>One seed, three moves.</b> Each dot is the seed after some number of steps of each move. Three
   steps along any axis return to the start, and every pair of dots has overlap $4/13$.</figcaption>
</figure>

Drawing each octonion entry as its four dials $(z_1,w_1,z_2,w_2)$, in the style of the
[visualization from the last post](/blog/2026_12_21_hp3_tight_simplex/#4-a-potential-visualization-language-for-these-solutions),
shows what the moves do to the coordinates ($S=X$ and $C=Z$ in the panel titles):

<figure markdown="1">
   <img src="op2_generators.png" class='large' alt="The three generators tau, b and a of the OP^2 construction, drawn as dial turns and entry shuffles">
   <figcaption><b>The three moves on the dials.</b> (a) $\tau$ turns the same three dials by $\pm120^\circ$ in every
   off-diagonal entry. (b) $b$ also turns three dials per entry, but which ones depends on the entry. (c) $a$
   moves entry $(i,j)$ to $(i{+}1,j{+}1)$, and (d) inside every entry fixes $z_1$ and cycles
   $w_1\to z_2\to w_2\to w_1$ (dashed steps are complex conjugated).</figcaption>
</figure>

## 6. Why it works: Pauli arithmetic

The 351 pairs collapse to a condition on the seed, much like the Fourier argument in the $\mathbb{HP}^2$
post.

Throughout this section, $E$ and $F$ stand for any of the nine Paulis $D_{pq}$ from section 5. They form an
orthogonal basis of $3\times3$ complex matrices: $\operatorname{tr}(E^\dagger F)=3$ if $E=F$, and $0$
otherwise. Expand both halves of the seed in this basis:

$$a_E=\operatorname{tr}(E^\dagger\rho),\qquad b_E=\operatorname{tr}(E^\dagger\Psi).$$

Each move $g=\tau^ra^pb^q$ is labelled by the phase power $r$ and the Pauli $D=D_{pq}$ it applies
(section 5). Conjugating one Pauli by another only produces a phase: $DED^\dagger=\epsilon_E(D)\,E$, with
$\epsilon_E(D)$ a cube root of unity. Explicitly, $D_{pq}D_{p'q'}D_{pq}^\dagger=\omega^{qp'-pq'}D_{p'q'}$.
Using the overlap formula from section 4, the overlap of the seed with its image $gP$ is

$$\operatorname{tr}\bigl(P\circ gP\bigr)=\tfrac13\sum_E\vert a_E\vert^2\epsilon_E(D)
+\tfrac23\operatorname{Re}\Bigl(\omega^r\sum_E\vert b_E\vert^2\epsilon_E(D)\Bigr).$$

Now suppose both halves have a flat Pauli spectrum: $\vert a_E\vert^2=\alpha$ for the 8 non-identity
Paulis (with $a_I=\operatorname{tr}\rho=1$), and $\vert b_E\vert^2=\beta$ for all 9. Since
$\sum_E\epsilon_E(D)=0$ for $D\neq I$, there are only three cases:

<div class="hp2-table-wrap">
<table class="hp2-table">
<thead>
<tr><th>Case</th><th>Overlap</th></tr>
</thead>
<tbody>
<tr><td>$D\neq I$</td><td>$\tfrac13(1-\alpha)$</td></tr>
<tr><td>$D=I$, $r\neq0$</td><td>$\tfrac13(1+8\alpha)-3\beta$</td></tr>
<tr><td>$g=1$ (the seed with itself)</td><td>$\tfrac13(1+8\alpha)+6\beta=1$</td></tr>
</tbody>
</table>
</div>

Equal overlaps in the first two rows force $\alpha=\beta$. The last row then forces
$\alpha=\beta=\tfrac1{13}$, and every overlap is $\tfrac13\cdot\tfrac{12}{13}=\tfrac4{13}$.

The sum of all 27 points is also immediate. Averaging $D\rho D^\dagger$ over the nine Paulis gives
$\tfrac13(\operatorname{tr}\rho)\,I$, which turns the $\rho$-halves into $9I$ in total. The $\Psi$-halves
cancel, because $1+\omega+\omega^2=0$.

So the seed needs a double SIC-like condition: $\rho$ has a flat Pauli spectrum, $\Psi$ has a flat Pauli
spectrum, both at level $1/13$, and $P\circ P=P$. Compare a qutrit SIC, where a pure state $\rho$ has
$\vert a_E\vert^2=1/4$ and there is no $\Psi$.

## 7. The seed

Thanks to an extra symmetry (explained below), the whole seed is determined by one complex number $L$: the
cube root

$$L^3=\frac{4+3\omega}{169},\qquad \operatorname{Im}L<0.$$

Since $\vert4+3\omega\vert^2=13$, this gives $\vert L\vert^2=\frac1{13}$, exactly the flat-spectrum level
from section 6. Only one of the three cube roots is in the lower half-plane. It's about
$-0.0701-0.2684i$; the other two give equally good seeds (see below).

The diagonal of the seed is

$$\xi_k=\tfrac13\bigl(1+\omega^{1-k}L+\omega^{k-1}\bar L\bigr),\qquad k=1,2,3,$$

numerically $\xi\approx(0.2866,\ 0.2018,\ 0.5116)$. The rest of the seed is also linear in $L$ and $\bar L$:

$$\rho=\begin{pmatrix}\xi_1 & \tfrac{i}{\sqrt3}\bar L & -\tfrac{i}{\sqrt3}L\\[2pt]
-\tfrac{i}{\sqrt3}L & \xi_2 & \tfrac{i}{\sqrt3}\,\omega\bar L\\[2pt]
\tfrac{i}{\sqrt3}\bar L & -\tfrac{i}{\sqrt3}\,\bar\omega L & \xi_3\end{pmatrix},\qquad
\Psi=\frac L3\begin{pmatrix}-\omega^2&-1&-\omega\\-\omega^2&-1&-1\\-1&-1&-\omega\end{pmatrix}
+\frac{\bar L}3\begin{pmatrix}-2\omega&1&\omega^2\\1&\omega^2&-2\\1&-2\omega&1\end{pmatrix}.$$

The flat spectrum is partly visible by eye: $a_Z=\bar L$ and $a_{Z^2}=L$, so both have
$\vert a\vert^2=\vert L\vert^2=1/13$.

### Why $(4+3\omega)/169$?

I first found $P$ numerically, by imposing the symmetry under $\tau,a,b$ and solving for the seed, and then
searched for its coordinates with an integer-relation search (PSLQ). Afterwards it turned out that the seed can
be derived exactly, with no numerics, from one more symmetry:

1. The space $J$ splits into 27 directions $f_w$, one for each label $w\in\lbrace 0,1,2\rbrace^3$, on which
   $\tau,a,b$ act by cube roots of unity. There is a further move $h$ of order 13 that does *not* commute with
   $\tau,a,b$. Instead it shuffles the labels: $h$ sends $f_w$ to a multiple of $f_{Mw}$, with
   $M=\left(\begin{smallmatrix}1&2&0\\0&1&1\\1&1&0\end{smallmatrix}\right)$ acting mod 3. After rescaling
   some coordinates by $\sqrt3$, $h$ is a matrix of rational numbers, and one checks exactly that it respects
   $\circ$ and has order 13.
2. The 26 non-identity Pauli components of a point come in 13 real planes: 4 in $\rho$ (pairs
   $E,E^\dagger$) and 9 in $\Psi$. $h$ cycles all 13 of them, so any point fixed by $h$ automatically has
   $\alpha=\beta$.
3. The elements of $J$ fixed by $h$ form a 3-dimensional space, spanned by $I$, $U$ and $\bar U$, where $U$
   is the fixed element with diagonal $(1,\bar\omega,\omega)$. Their products are
   $U\circ U=(1-3\omega)\,\bar U$ and $U\circ\bar U=13\,I$.
4. Try $P=\tfrac13(I+\ell U+m\bar U)$. Then $P\circ P=P$ exactly when $\ell m=\tfrac1{13}$ and
   $m=(1-3\omega)\ell^2$, that is, when $\ell^3=\frac{1}{13(1-3\omega)}=\frac{4+3\omega}{169}$.

The three cube roots give three points fixed by $h$. They are mutually orthogonal, sum to $I$, and each one
seeds a tight simplex. The seed above is $P=\tfrac13(I+LU+\bar L\bar U)$, written out in qutrit coordinates.

### How small a field do we need?

Here's a way to write down all 27 points without ever taking a complex cube root. Put $t=\xi_1$.
Then $3t-1=L+\bar L$, so cubing both sides and using $L\bar L=1/13$ gives

$$169t^3-169t^2+52t-5=0,\qquad \frac14<t<\frac13.$$

The polynomial changes sign at each step from $0$ to $1/4$ to $1/3$ to $1$, so the interval picks out
just one root. The other two diagonal entries are the other two roots:

$$\xi_2=2-10t+13t^2,\qquad \xi_3=-1+9t-13t^2.$$

You can check this simply by substitution. Now recover $L=t+\omega\xi_2+\omega^2\xi_3$.
This is the root I chose above: $\xi_2<\xi_3$, so its imaginary part is negative.

That's it! Every complex dial is of the form $a+i\sqrt3\,b$, with $a$ and $b$ quadratic polynomials
in $t$ with rational coefficients. Multiplying by $\omega$ keeps it in that form, and the shift just
permutes entries. So **all the real coordinates of all 27 points lie in the same degree-six field**
$\mathbb Q(t,\sqrt3)$.

## 8. Verification

I used numerics to find the example, but you don't need them to reproduce it. The
[appendix](#appendix-checking-the-solution-in-python) starts with the cubic above and builds the
whole configuration using only Python's standard library. Here's what it checks:

<div class="hp2-table-wrap">
<table class="hp2-table">
<thead>
<tr><th>Check</th><th>Method</th><th>Result</th></tr>
</thead>
<tbody>
<tr><td class="label">Seed</td><td>expand both halves in the Pauli basis</td><td>all 17 squared magnitudes from section 6 equal $1/13$</td></tr>
<tr><td class="label">Moves</td><td>check a basis of $J$ and all 378 unordered basis pairs, including repeats</td><td>$\tau,a,b$ commute, have order 3 and respect $\circ$</td></tr>
<tr><td class="label">Points</td><td>apply the 27 moves and square each matrix</td><td>27 distinct trace-one idempotents</td></tr>
<tr><td class="label">Simplex</td><td>check every pair and add up the points</td><td>all 351 overlaps equal $4/13$ and $\sum P=9I$</td></tr>
</tbody>
</table>
</div>

As a separate check, deriving the seed from the order-13 symmetry in section 7 gives the same
27 coordinates, and applying the moves gives the same point at every label $(r,p,q)$.

I both wish for this to be and not be the last post in this series! Simplex hunting is not a sustainable
hobby...

**Dec 24 Update:** I added an [explicit algebraic verifier](#appendix-checking-the-solution-in-python)
that constructs all 27 points and checks all 351 overlaps without floating-point arithmetic.

## References

1. H. Cohn, A. Kumar, G. Minton, *Optimal simplices and codes in projective spaces*,
   Geom. Topol. 20 (2016); [arXiv:1308.3188](https://arxiv.org/abs/1308.3188). See Theorem 5.9.
2. J. C. Baez, *The octonions*, Bull. Amer. Math. Soc. 39 (2002) 145–205;
   [arXiv:math/0105155](https://arxiv.org/abs/math/0105155).

## Appendix: checking the solution in Python

The trick is to keep the dials complex. Put $d=i\sqrt3$. Each dial is just six rational numbers,
the coefficients of $1,t,t^2,d,dt,dt^2$. To multiply, replace $d^2$ by $-3$ and $t^3$ by
$t^2-4t/13+5/169$. Complex conjugation just flips the last three signs. No need to evaluate $t$,
even once. In fact, the same calculation checks all three conjugate seeds at once.

Copy this into a file and run it with Python 3.9 or later, with assertions enabled. The dictionary
`points` contains the 27 matrices indexed by $(r,p,q)$. Each entry is the tuple $(c,u_1,u_2,u_3)$
from section 4.

```python
from fractions import Fraction as F
from functools import cache
from itertools import combinations, combinations_with_replacement, product


class Dial(tuple):
    def __new__(cls, *coeffs):
        return super().__new__(cls, coeffs + (0,) * (6 - len(coeffs)))

    @cache
    def __add__(x, y):
        return Dial(*(a + b for a, b in zip(x, y)))

    def __neg__(x):
        return Dial(*(-a for a in x))

    def __sub__(x, y):
        return x + (-y)

    def bar(x):
        return Dial(*x[:3], *(-a for a in x[3:]))

    @cache
    def __mul__(x, y):
        parts = [[0] * 5 for _ in range(2)]
        for i, a in enumerate(x):
            for j, b in enumerate(y):
                h = i // 3 + j // 3             # power of d
                parts[h % 2][i % 3 + j % 3] += a*b * (-3 if h == 2 else 1)
        for p in parts:
            for k in (4, 3):
                p[k-1] += p[k]
                p[k-2] -= F(4, 13) * p[k]
                p[k-3] += F(5, 169) * p[k]
        return Dial(*parts[0][:3], *parts[1][:3])

    def __truediv__(x, n):
        return x * Dial(F(1, n))


R = range(3)
zero, one = Dial(0), Dial(1)
t, d = Dial(0, 1), Dial(0, 0, 0, 1)
w = (d - one) / 2
phase = (one, w, w*w)

# Section 7
x1 = t
x2 = Dial(2, -10, 13)
x3 = one - x1 - x2
L = x1 + w*x2 + w*w*x3
Lb = L.bar()
assert L*L*L == (Dial(4) + Dial(3)*w) / 169 and L*Lb == one / 13
c = d / 3
rho = [[x1, c*Lb, -c*L], [-c*L, x2, c*w*Lb], [c*Lb, -c*w*w*L, x3]]
A = [[-w*w, -one, -w], [-w*w, -one, -one], [-one, -one, -w]]
B = [[-w-w, one, w*w], [one, w*w, Dial(-2)], [one, -w-w, one]]
Psi = [[(L*A[i][j] + Lb*B[i][j]) / 3 for j in R] for i in R]

for M in (rho, Psi):
    for p, q in product(R, repeat=2):
        if M is rho and p == q == 0:
            continue
        a = sum((phase[-q*j % 3] * M[(j+p) % 3][j] for j in R), zero)
        assert a * a.bar() == one / 13
print("All 17 Pauli weights are 1/13")


# Section 4: octonions in complex coordinates
@cache
def omul(x, y):
    c, *u = x
    e, *v = y
    scalar = c*e - sum((a*b.bar() for a, b in zip(u, v)), zero)
    cross = [u[i-2]*v[i-1] - u[i-1]*v[i-2] for i in R]
    return (scalar, *(c*v[i] + e.bar()*u[i] + cross[i].bar() for i in R))


def matrix(entry):
    return tuple(tuple(entry(i, j) for j in R) for i in R)


def herm(diag, off):
    def entry(i, j):
        if i == j:
            return (diag[i], zero, zero, zero)
        x = off[(-i-j) % 3]
        if j == (i+1) % 3:
            return x
        return (x[0].bar(), *(-a for a in x[1:]))
    return matrix(entry)


def jordan(X, Y):
    def entry(i, j):
        terms = [omul(A[i][k], B[k][j]) for A, B in ((X, Y), (Y, X)) for k in R]
        return tuple(sum(col, zero) / 2 for col in zip(*terms))
    return matrix(entry)


def trace(X):
    return sum((X[i][i][0] for i in R), zero)


P = herm([x1, x2, x3], [(rho[i][j], *(Psi[m][k] for m in R))
                        for k, (i, j) in enumerate(((1, 2), (2, 0), (0, 1)))])


# Section 5: apply the clock before the shift. The u-part in position
# (i,j) comes from column k = -i-j (mod 3) of Psi, up to a sign.
def move(X, r, p, q):
    def entry(row, col):
        i, j = (row-p) % 3, (col-p) % 3
        c, *u = X[i][j]
        k = (-i-j) % 3
        v = [phase[(r + q*(m-k)) % 3] * u[m] for m in R]
        return (phase[q*(i-j) % 3]*c, *(v[m-p] for m in R))
    return matrix(entry)


def basis():
    for n in range(27):
        diag = [zero]*3
        off = [[zero]*4 for _ in R]
        if n < 3:
            diag[n] = one
        else:
            k, slot = divmod(n-3, 8)
            off[k][slot//2] = (one, d)[slot % 2]
        yield herm(diag, [tuple(x) for x in off])


gens = [(1, 0, 0), (0, 1, 0), (0, 0, 1)]
J = list(basis())
for g in gens:
    assert move(P, *g) != P
    for X in J:
        assert move(move(move(X, *g), *g), *g) == X
        for h in gens:
            assert move(move(X, *g), *h) == move(move(X, *h), *g)
    for X, Y in combinations_with_replacement(J, 2):
        assert move(jordan(X, Y), *g) == jordan(move(X, *g), move(Y, *g))
print("Three commuting Jordan automorphisms of order 3")

points = {s: move(P, *s) for s in product(R, repeat=3)}
assert len(set(points.values())) == 27
for X in points.values():
    assert trace(X) == one and jordan(X, X) == X
for X, Y in combinations(points.values(), 2):
    assert trace(jordan(X, Y)) == Dial(4) / 13
for i, j in product(R, repeat=2):
    total = tuple(sum(col, zero) for col in zip(*(X[i][j] for X in points.values())))
    assert total == (Dial(9) if i == j else zero, zero, zero, zero)
print("27 trace-one idempotents, all 351 overlaps = 4/13, sum = 9I")
```

Expected output:

```text
All 17 Pauli weights are 1/13
Three commuting Jordan automorphisms of order 3
27 trace-one idempotents, all 351 overlaps = 4/13, sum = 9I
```
