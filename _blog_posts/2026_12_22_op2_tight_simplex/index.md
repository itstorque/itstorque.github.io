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
turned to the octonions instead: the *octonionic* projective plane $\mathbb{OP}^2$, also called the Cayley
plane.

Cohn, Kumar, and Minton proved that a maximal configuration of 27 equiangular points exists there, using a
computer-assisted argument [1]. As far as I can tell, no explicit coordinates are known. This post gives one
explicit example, checked in exact arithmetic. It turns out to be a **qutrit Pauli construction**: a single
seed, moved around by the qutrit clock and shift operators, plus one extra phase that only the octonions
provide.

If you just want to see the points, jump straight to the [result](#result).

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

Writing $a=z_1+w_1j$ and $b=z_2+w_2j$, an octonion is just **four complex numbers**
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
here, so we use the symmetrised product

$$X\circ Y=\tfrac12(XY+YX).$$

- A **point** is a $P\in J$ with $P\circ P=P$ and $\operatorname{tr}P=1$.
- The **overlap** of two points is $\operatorname{tr}(P\circ Q)$.

Over $\mathbb C$ or $\mathbb H$ this is exactly the usual setup: $P=vv^\ast$ satisfies $P\circ P=P^2=P$,
and $\operatorname{tr}(P\circ Q)=\vert\langle v,w\rangle\vert^2$.

The argument from the $\mathbb{HP}^2$ post goes through unchanged with $27$ in place of $15$: at most $27$
points can be equiangular, and if there are $27$, then every overlap equals

$$\frac{N-3}{3(N-1)}=\frac{24}{78}=\frac4{13},\qquad\text{and}\qquad \sum_aP_a=9I .$$

## 4. Octonions as qutrits

Here is the change of viewpoint that makes everything work. Split each octonion into a **complex part** and
a **complex 3-vector**:

$$c=z_1=o_0+io_1,\qquad u=(w_1,\ z_2,\ \bar w_2)=(o_2+io_3,\ o_4+io_5,\ o_6-io_7).$$

The conjugate on the last entry is there so that multiplying the octonion on the left by $i$ multiplies
$c$ and all three entries of $u$ by $i$. So an octonion is "a complex number plus a vector in $\mathbb C^3$".

Applied to a whole matrix $X\in J$, this gives a pair $(\rho,\Psi)$:

- $\rho$: the $3\times3$ **Hermitian** complex matrix made of the diagonal and the complex parts of the
  entries. This is a qutrit observable.
- $\Psi$: the $3\times3$ **arbitrary** complex matrix whose $k$-th column is the $u$-part of $x_k$. You can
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

Both are classical examples of symmetries of $J$ [2], and the script in the appendix also checks that they
respect $\circ$. In the qutrit picture both are just matrix multiplication:

$$\varphi(A)\,\psi(M):\qquad \rho\mapsto A\rho A^\dagger,\qquad \Psi\mapsto M\Psi A^\dagger.$$

## 5. The result {#result}

Let $\omega=e^{2\pi i/3}$. The qutrit **shift** $X$ and **clock** $Z$ are

$$X\vert k\rangle=\vert k+1\rangle,\qquad Z=\operatorname{diag}(1,\omega,\omega^2),\qquad ZX=\omega XZ,$$

and the nine qutrit Paulis are $D_{pq}=X^pZ^q$ for $p,q\in\{0,1,2\}$. The construction uses three moves:

$$\tau=\psi(\omega I),\qquad a=\varphi(X)\,\psi(X),\qquad b=\varphi(Z)\,\psi(Z).$$

Each has order 3, and they commute. Combining them, $g=\tau^r a^p b^q$ acts as

$$\rho\mapsto D_{pq}\,\rho\,D_{pq}^\dagger,\qquad \Psi\mapsto \omega^r\,D_{pq}\,\Psi\,D_{pq}^\dagger.$$

So $a$ and $b$ apply the qutrit Pauli group to both halves at once, and $\tau$ is an extra phase that only
sees $\Psi$. Together they give $3\cdot3\cdot3=27$ moves.

**Theorem.** Let $P$ be the seed in [section 7](#7-the-seed). Then the 27 points

$$P_{rpq}=\tau^r a^p b^q(P),\qquad (r,p,q)\in\{0,1,2\}^3,$$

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

The nine Paulis form an orthogonal basis of $3\times3$ complex matrices, with
$\operatorname{tr}(E^\dagger F)=3\,\delta_{EF}$. Expand both halves of the seed in it:

$$a_E=\operatorname{tr}(E^\dagger\rho),\qquad b_E=\operatorname{tr}(E^\dagger\Psi).$$

Conjugating one Pauli by another only produces a phase: $DED^\dagger=\epsilon_E(D)\,E$ with $\epsilon_E(D)$ a cube
root of unity. Explicitly, $D_{pq}D_{p'q'}D_{pq}^\dagger=\omega^{qp'-pq'}D_{p'q'}$. Using the overlap formula
from section 4, the overlap of the seed with its image under $g\leftrightarrow(r,D)$ is

$$\operatorname{tr}\bigl(P\circ gP\bigr)=\tfrac13\sum_E\vert a_E\vert^2\epsilon_E(D)
+\tfrac23\operatorname{Re}\Bigl(\omega^r\sum_E\vert b_E\vert^2\epsilon_E(D)\Bigr).$$

Now suppose both halves have a **flat Pauli spectrum**: $\vert a_E\vert^2=\alpha$ for the 8 non-identity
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

So the seed needs a **double SIC-like condition**: $\rho$ has a flat Pauli spectrum, $\Psi$ has a flat Pauli
spectrum, both at level $1/13$, and $P\circ P=P$. Compare a qutrit SIC, where a pure state $\rho$ has
$\vert a_E\vert^2=1/4$ and there is no $\Psi$.

## 7. The seed

The whole seed is determined by **one complex number** $L$: the cube root

$$L^3=\frac{4+3\omega}{169},\qquad L\approx-0.0701-0.2684i .$$

Since $\vert4+3\omega\vert^2=13$, this gives $\vert L\vert^2=\frac1{13}$, exactly the flat-spectrum level
from section 6. Of the three cube roots, I take the one above; the other two give equally good seeds (see
below).

$L$ can also be written with 13th roots of unity. Let $\zeta=e^{2\pi i/13}$ and group the twelve powers
$\zeta,\dots,\zeta^{12}$ into three sums of four:

$$\eta_0=\zeta+\zeta^5+\zeta^8+\zeta^{12},\qquad
\eta_1=\zeta^2+\zeta^3+\zeta^{10}+\zeta^{11},\qquad
\eta_2=\zeta^4+\zeta^6+\zeta^7+\zeta^9 .$$

Each $\eta_k$ is real. Then

$$L=-\frac{\eta_0+\omega\,\eta_1+\omega^2\eta_2}{13},$$

and the diagonal of the seed is

$$\xi_k=\tfrac13\bigl(1+\omega^{1-k}L+\omega^{k-1}\bar L\bigr)=\frac{4-\eta_{k-1}}{13},\qquad k=1,2,3.$$

Numerically $\xi\approx(0.2866,\ 0.2018,\ 0.5116)$.
The rest of the seed is linear in $L$ and $\bar L$:

$$\rho=\begin{pmatrix}\xi_1 & \tfrac{i}{\sqrt3}\bar L & -\tfrac{i}{\sqrt3}L\\[2pt]
-\tfrac{i}{\sqrt3}L & \xi_2 & \tfrac{i}{\sqrt3}\,\omega\bar L\\[2pt]
\tfrac{i}{\sqrt3}\bar L & -\tfrac{i}{\sqrt3}\,\bar\omega L & \xi_3\end{pmatrix},\qquad
\Psi=\frac L3\begin{pmatrix}-\omega^2&-1&-\omega\\-\omega^2&-1&-1\\-1&-1&-\omega\end{pmatrix}
+\frac{\bar L}3\begin{pmatrix}-2\omega&1&\omega^2\\1&\omega^2&-2\\1&-2\omega&1\end{pmatrix}.$$

The flat spectrum is partly visible by eye: $a_Z=\bar L$ and $a_{Z^2}=L$, so both have
$\vert a\vert^2=\vert L\vert^2=1/13$.

### Where it comes from

I first found $P$ numerically, by imposing the symmetry under $\tau,a,b$ and solving for the seed, and then
recognised its coordinates with an integer-relation search (PSLQ). Afterwards it turned out that the seed can
be derived exactly, with no numerics, from one more symmetry:

1. The space $J$ splits into 27 directions $f_w$, one for each label $w\in\{0,1,2\}^3$, on which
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
The only choice is which cube root to call $L$; I took the one with $\xi_1\approx0.2866$.

## 8. Verification

The theorem is a finite computation, so it can be checked exactly:

<div class="hp2-table-wrap">
<table class="hp2-table">
<thead>
<tr><th>Check</th><th>Method</th><th>Result</th></tr>
</thead>
<tbody>
<tr><td class="label">Exact certificate</td><td>arithmetic in $\mathbb Q(\xi_1,\sqrt3)$, all 27 points written out</td><td>$P\circ P=P$, $\operatorname{tr}P=1$; $\tau,a,b$ respect $\circ$, have order 3 and commute; all $351$ overlaps equal $4/13$; $\sum P=9I$</td></tr>
<tr><td class="label">Independent numerics</td><td>separate code rebuilding $\mathbb O$, $\varphi$, $\psi$, $\tau,a,b$ from sections 2–5</td><td>overlaps within $1.2\times10^{-15}$ of $4/13$; $\sum P$ within $3.6\times10^{-15}$ of $9I$</td></tr>
<tr><td class="label">Exact derivation</td><td>computer algebra over $\mathbb Q(\omega)$, from $h$ (section 7)</td><td>reproduces the seed in all 27 coordinates</td></tr>
<tr><td class="label">Appendix script</td><td>numerics, plus exact algebra with $L$, $\bar L$, $\omega$, $\sqrt3$ as symbols</td><td>all checks pass (output below)</td></tr>
<tr><td class="label">Negative control</td><td>change one entry of $\Psi$</td><td>the checks fail, as they should</td></tr>
</tbody>
</table>
</div>

The script is short enough to include in full; see the [appendix](#appendix-checking-the-solution-in-python).

## 9. Scope

- This is **one** explicit configuration in a 56-dimensional family [1]. Numerically, the tight simplices
  that are a single orbit of the 27 moves form a 4-dimensional slice of that family; I have not proved this.
- Numerically, the configuration has exactly $351=27\cdot13$ symmetries: the 27 moves combined with powers of
  $h$. This comes from an exhaustive numerical search, so it is evidence, not a proof.
- My literature search found no earlier explicit construction, but it was not exhaustive. I would love to hear
  about anything I missed!

## References

1. H. Cohn, A. Kumar, G. Minton, *Optimal simplices and codes in projective spaces*,
   Geom. Topol. 20 (2016); [arXiv:1308.3188](https://arxiv.org/abs/1308.3188). See Theorem 5.9.
2. J. C. Baez, *The octonions*, Bull. Amer. Math. Soc. 39 (2002) 145–205;
   [arXiv:math/0105155](https://arxiv.org/abs/math/0105155).

## Appendix: checking the solution in Python

The script below builds the octonions from pairs of quaternions, writes down the seed from the formulas in
section 7, and checks everything in two independent ways:

- **numerically**, in double precision: the three moves (order 3, commuting, respecting $\circ$, and acting
  as in section 5), and then all 27 points, all $351$ overlaps, and $\sum P=9I$;
- **exactly**, with SymPy: $L$, $\bar L$, $\omega$ and $\sqrt3$ are treated as symbols subject only to
  $\vert L\vert^2=\tfrac1{13}$, $L^3=\tfrac{4+3\omega}{169}$, $\omega^2+\omega+1=0$ and $(\sqrt3)^2=3$. Then
  $P\circ P-P$, $\operatorname{tr}P-1$ and the 17 Pauli weights minus $\tfrac1{13}$ must all reduce to exactly
  zero. By section 6, this is all the seed needs. (Since only the relations on $L$ are used, this covers all
  three cube roots at once.)

It needs only `numpy` and `sympy`, and takes a few seconds.

```python
"""Check the 27-point tight simplex in OP^2, numerically and exactly.

Needs numpy and sympy:  pip install numpy sympy
"""

import itertools

import numpy as np
import sympy as sp

# ---------------------------------------------------------------------------
# Octonions are pairs of quaternions, quaternions are pairs of complex numbers,
# complex numbers are pairs of reals ("Cayley-Dickson"):
#     (a, b)(c, d) = (ac - conj(d) b,  d a + b conj(c)).
# An octonion is a list of 8 real components (o0, ..., o7). The functions work
# for floats and for sympy expressions alike.
# ---------------------------------------------------------------------------


def conj(x):
    return [x[0]] + [-c for c in x[1:]]


def omul(x, y):
    if len(x) == 1:
        return [x[0] * y[0]]
    h = len(x) // 2
    a, b, c, d = x[:h], x[h:], y[:h], y[h:]
    first = [p - q for p, q in zip(omul(a, c), omul(conj(d), b))]
    second = [p + q for p, q in zip(omul(d, a), omul(b, conj(c)))]
    return first + second


# A point of OP^2 is a 3x3 Hermitian octonion matrix: a 3x3 grid of octonions.
def matmul(A, B):
    return [[[sum(t) for t in zip(*(omul(A[i][k], B[k][j]) for k in range(3)))]
             for j in range(3)] for i in range(3)]


def jordan(A, B):                                   # A o B = (AB + BA)/2
    AB, BA = matmul(A, B), matmul(B, A)
    return [[[(p + q) / 2 for p, q in zip(AB[i][j], BA[i][j])] for j in range(3)] for i in range(3)]


def trace(A):
    return A[0][0][0] + A[1][1][0] + A[2][2][0]


# ---------------------------------------------------------------------------
# Qutrit coordinates. An octonion o has a complex part c = o0 + i o1 and three
# more complex numbers u = (o2 + i o3, o4 + i o5, o6 - i o7). A point X becomes
#   rho = 3x3 Hermitian complex matrix (diagonal + complex parts of the entries)
#   Psi = 3x3 complex matrix whose column k is the u-part of x_k,
# where x1 = X[1][2], x2 = X[2][0], x3 = X[0][1] (0-indexed).
# ---------------------------------------------------------------------------
UPPER = [(1, 2), (2, 0), (0, 1)]                    # where x1, x2, x3 live


def octonion(c, u, re, im):
    return [re(c), im(c), re(u[0]), im(u[0]), re(u[1]), im(u[1]), re(u[2]), -im(u[2])]


def from_qutrit(rho, Psi, re, im):
    zero = 0 * re(rho[0][0])
    X = [[None] * 3 for _ in range(3)]
    for k in range(3):
        X[k][k] = [re(rho[k][k])] + [zero] * 7
    for k, (i, j) in enumerate(UPPER):
        X[i][j] = octonion(rho[i][j], [Psi[r][k] for r in range(3)], re, im)
        X[j][i] = conj(X[i][j])
    return X


def seed_qutrit(L, Lb, w, wb, c):
    """The seed of section 5: everything is linear in L and its conjugate Lb.
    w = omega, wb = conj(omega), c = i/sqrt3."""
    xi = [(1 + w ** ((1 - k) % 3) * L + w ** ((k - 1) % 3) * Lb) / 3 for k in (1, 2, 3)]
    rho = [[xi[0], c * Lb, -c * L],
           [-c * L, xi[1], c * w * Lb],
           [c * Lb, -c * wb * L, xi[2]]]
    A = [[-w**2, -1, -w], [-w**2, -1, -1], [-1, -1, -w]]
    B = [[-2 * w, 1, w**2], [1, w**2, -2], [1, -2 * w, 1]]
    Psi = [[(L * A[r][s] + Lb * B[r][s]) / 3 for s in range(3)] for r in range(3)]
    return rho, Psi


# ---------------------------------------------------------------------------
# 1. Numerical check (double precision)
# ---------------------------------------------------------------------------
w = np.exp(2j * np.pi / 3)
z13 = np.exp(2j * np.pi / 13)
eta = [sum(z13**e for e in S) for S in ((1, 5, 8, 12), (2, 3, 10, 11), (4, 6, 7, 9))]
L = -(eta[0] + w * eta[1] + w**2 * eta[2]) / 13   # a cube root of (4 + 3w)/169
assert abs(L**3 - (4 + 3 * w) / 169) < 1e-15

re, im = np.real, np.imag
rho, Psi = seed_qutrit(L, np.conj(L), w, np.conj(w), 1j / np.sqrt(3))
P = from_qutrit(rho, Psi, re, im)


def to_array(X):
    return np.array(X, dtype=float)


# the three moves, acting on (rho, Psi); X = shift, Z = clock
SHIFT = np.roll(np.eye(3), 1, axis=0)
CLOCK = np.diag([1, w, w * w])


def split(X):
    X = to_array(X)
    rho = X[:, :, 0] + 1j * X[:, :, 1]
    Psi = np.array([[X[i, j, 2] + 1j * X[i, j, 3], X[i, j, 4] + 1j * X[i, j, 5], X[i, j, 6] - 1j * X[i, j, 7]]
                    for i, j in UPPER]).T
    return rho, Psi


def oct_from_complex(A):                           # complex 3x3 matrix -> octonion matrix
    return [[[A[i, j].real, A[i, j].imag] + [0.0] * 6 for j in range(3)] for i in range(3)]


def phi(A, X):                                     # X -> A X A^dagger, done in octonions
    return matmul(matmul(oct_from_complex(A), X), oct_from_complex(A.conj().T))


def psi(M, X):                                     # u -> M u in every entry
    out = [[None] * 3 for _ in range(3)]
    for i in range(3):
        for j in range(3):
            o = X[i][j]
            u = M @ np.array([o[2] + 1j * o[3], o[4] + 1j * o[5], o[6] - 1j * o[7]])
            out[i][j] = [o[0], o[1], u[0].real, u[0].imag, u[1].real, u[1].imag, u[2].real, -u[2].imag]
    return out


moves = {"tau": lambda X: psi(w * np.eye(3), X),
         "a": lambda X: phi(SHIFT, psi(SHIFT, X)),
         "b": lambda X: phi(CLOCK, psi(CLOCK, X))}

rng = np.random.default_rng(1)


def random_point():
    rho = rng.standard_normal((3, 3)) + 1j * rng.standard_normal((3, 3))
    return from_qutrit(rho + rho.conj().T, rng.standard_normal((3, 3)) + 1j * rng.standard_normal((3, 3)), re, im)


Xr, Yr = random_point(), random_point()
move_err = 0.0
for name, g in moves.items():
    move_err = max(move_err,
                   np.abs(to_array(g(g(g(Xr)))) - to_array(Xr)).max(),                        # order 3
                   np.abs(to_array(g(jordan(Xr, Yr))) - to_array(jordan(g(Xr), g(Yr)))).max())  # keeps o
for g, h in itertools.combinations(moves.values(), 2):
    move_err = max(move_err, np.abs(to_array(g(h(Xr))) - to_array(h(g(Xr)))).max())        # commute

points = []
for r, p, q in itertools.product(range(3), repeat=3):
    X = P
    for g, k in zip(moves.values(), (r, p, q)):
        for _ in range(k):
            X = g(X)
    points.append(X)
    D = np.linalg.matrix_power(SHIFT, p) @ np.linalg.matrix_power(CLOCK, q)
    rX, PX = split(X)                              # check the qutrit rule of section 3
    move_err = max(move_err, np.abs(rX - D @ rho @ D.conj().T).max(),
                   np.abs(PX - w**r * D @ np.array(Psi) @ D.conj().T).max())

idem_err = max(np.abs(to_array(jordan(X, X)) - to_array(X)).max() for X in points)
trace_err = max(abs(trace(X) - 1) for X in points)
overlap_err = max(abs(trace(jordan(X, Y)) - 4 / 13) for X, Y in itertools.combinations(points, 2))
total = sum(to_array(X) for X in points)
I9 = np.zeros((3, 3, 8))
for k in range(3):
    I9[k, k, 0] = 9
frame_err = np.abs(total - I9).max()

print(f"L = {L:.6f},  |L|^2 = {abs(L)**2:.6f} (1/13 = {1/13:.6f})")
print(f"numerical: moves (order 3, commute, keep o, qutrit rule) max error = {move_err:.1e}")
print(f"numerical: max |P o P - P| = {idem_err:.1e},  max |tr P - 1| = {trace_err:.1e}  (27 points)")
print(f"numerical: max |tr(P o Q) - 4/13| = {overlap_err:.1e}  (351 pairs)")
print(f"numerical: max |sum P - 9I| = {frame_err:.1e}")
assert max(move_err, idem_err, trace_err, overlap_err, frame_err) < 1e-12

# ---------------------------------------------------------------------------
# 2. Exact check of the seed
#    L, Lb (its conjugate), w = omega and s = sqrt3 become symbols, subject only
#    to their defining relations. Then P o P - P, tr P - 1 and the 17 Pauli
#    weights minus 1/13 must all reduce to exactly 0.
# ---------------------------------------------------------------------------
Ls, Lbs, ws, s = sp.symbols("L Lb w s")
relations = sp.groebner(
    [ws**2 + ws + 1,                                # omega^2 + omega + 1 = 0
     s**2 - 3,                                      # s = sqrt(3)
     Ls * Lbs - sp.Rational(1, 13),                 # |L|^2 = 1/13
     Ls**3 - (4 + 3 * ws) / 169],                   # L^3 = (4 + 3 omega)/169
    Ls, Lbs, ws, s, order="lex")


def reduce(e):
    return relations.reduce(sp.expand(e))[1]


MINUS_I = -(2 * ws + 1) * s / 3                     # 1/i = -i = -(2 omega + 1)/sqrt3


def cconj(e):                                       # complex conjugation
    return sp.sympify(e).subs({Ls: Lbs, Lbs: Ls, ws: ws**2}, simultaneous=True)


def re_s(e):
    return reduce((e + cconj(e)) / 2)


def im_s(e):
    return reduce((e - cconj(e)) * MINUS_I / 2)


rho_s, Psi_s = seed_qutrit(Ls, Lbs, ws, ws**2, (2 * ws + 1) / 3)    # i/sqrt3 = (2 omega + 1)/3
P_s = from_qutrit(rho_s, Psi_s, re_s, im_s)
PP = jordan(P_s, P_s)
assert all(reduce(PP[i][j][k] - P_s[i][j][k]) == 0 for i in range(3) for j in range(3) for k in range(8))
assert reduce(trace(P_s) - 1) == 0

Xq = sp.Matrix(3, 3, lambda i, j: 1 if i == (j + 1) % 3 else 0)
Zq = sp.diag(1, ws, ws**2)
for p, q in itertools.product(range(3), repeat=2):
    E = Xq**p * Zq**q
    Edag = E.T.applyfunc(cconj)
    a = (Edag * sp.Matrix(rho_s)).trace()
    b = (Edag * sp.Matrix(Psi_s)).trace()
    if (p, q) != (0, 0):
        assert reduce(a * cconj(a) - sp.Rational(1, 13)) == 0
    assert reduce(b * cconj(b) - sp.Rational(1, 13)) == 0
print("exact:     P o P = P, tr P = 1, and all 17 Pauli weights are exactly 1/13")
```

Expected output:

```text
L = -0.070064-0.268354j,  |L|^2 = 0.076923 (1/13 = 0.076923)
numerical: moves (order 3, commute, keep o, qutrit rule) max error = 7.5e-15
numerical: max |P o P - P| = 4.4e-16,  max |tr P - 1| = 3.3e-16  (27 points)
numerical: max |tr(P o Q) - 4/13| = 3.3e-16  (351 pairs)
numerical: max |sum P - 9I| = 1.8e-15
exact:     P o P = P, tr P = 1, and all 17 Pauli weights are exactly 1/13
```
