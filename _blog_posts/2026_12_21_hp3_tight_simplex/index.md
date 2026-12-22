---
title: Wait... there's more? A 28-point tight simplex in $\mathbb{HP}^3$
date: "2026/12/21"
emoji: "<p style='font-size: 1.5rem; padding:0;margin:0;'>$\\mathbb{HP}^3$</p>"
summary:
    28 equiangular quaternionic lines in $\mathbb{HP}^3$ with small integer coordinates, a tight simplex that was conjectured not to exist.

share_title: "Wait... there's more? A 28-point tight simplex in ℍℙ³"
share_description: "28 equiangular quaternionic lines in ℍℙ³ with small integer coordinates, a tight simplex that was conjectured not to exist."
share_image: /blog/2026_12_21_hp3_tight_simplex/hp3_figure.png
share_image_width: 2147
share_image_height: 1098
post_published: true
---

In my [last post](/blog/2026_12_18_hp2_tight_simplex/) I wrote down an explicit set of 15
equiangular lines in $\mathbb{HP}^2$, a quaternionic analogue of a *SIC-POVM*. This, to my knowledge,
provided the first closed-form explicit representative for a problem that was previously proven
via a numerical existence proof with no explicit candidate.

As conjectured in that post, it turns out one can generalize this to at least one dimension larger ($\mathbb{HP}^3$)...
This post describes 28 equiangular lines in $\mathbb{HP}^3$, the largest number possible, written with
small *integer* quaternions. Cohn, Kumar, and Minton conjectured that no such configuration
exists [1], so this was a fun surprise!

Feel free to jump straight to the [result](#result).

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

## 1. Reminder on the Problem

A tight simplex in $\mathbb{HP}^{d-1}$ is a set of unit vectors in $\mathbb H^d$ whose lines
are pairwise equiangular and as numerous as possible. The real space of $d\times d$
quaternionic Hermitian matrices has dimension $d(2d-1)$, so there are at most $d(2d-1)$ such
lines, and when that bound is reached every squared overlap equals

$$\vert\langle v,w\rangle\vert^2=\frac{2}{2d+1}.$$

These are the quaternionic-analogues of SIC-POVMs ($d^2$ lines in $\mathbb C^d$ with
overlaps $=1/(d+1)$). Here is what was known:

<div class="hp2-table-wrap">
<table class="hp2-table">
<thead>
<tr><th>$d$</th><th>Space</th><th class="num">Lines</th><th class="num">Overlap</th><th>Status before this post</th><th>This post / upcoming write-up</th></tr>
</thead>
<tbody>
<tr><td>$2$</td><td>$\mathbb{HP}^1$</td><td class="num">$6$</td><td class="num">$2/5$</td><td>exists ($\mathbb{HP}^1$ is the sphere $S^4$, and these are a regular simplex)</td><td>—</td></tr>
<tr><td>$3$</td><td>$\mathbb{HP}^2$</td><td class="num">$15$</td><td class="num">$2/7$</td><td>exists: computer-assisted proof [1]; explicit coordinates in my last post</td><td>Proved (<a href="/blog/2026_12_18_hp2_tight_simplex/">last post</a>) with exact coordinates.</td></tr>
<tr><td>$4$</td><td>$\mathbb{HP}^3$</td><td class="num">$28$</td><td class="num">$2/9$</td><td>conjectured <b>not</b> to exist [1]</td><td>Disproved the conjecture in this post via an existence proof. Follow-up work to provide a full family of such solutions -- here we investigate the most symmetric candidate which we initially stumbled on.</td></tr>
<tr><td>$5$</td><td>$\mathbb{HP}^4$</td><td class="num">$45$</td><td class="num">$2/11$</td><td>conjectured not to exist [1]</td><td>Still open</td></tr>
</tbody>
</table>
</div>

Cohn, Kumar, and Minton failed to find approximate numerical solutions for 22 to 28 points
in $\mathbb{HP}^3$ ($d=4$), and suggested that $\mathbb{HP}^2$ might be the only quaternionic case where
the bound is attained [1]. Later papers describe $d\geq4$ as open, with the evidence pointing
towards nonexistence [2, 3].

## 2. The result {#result}

The construction follows the same recipe as the $\mathbb{HP}^2$ post, scaled up. Beyond just
defining a clock $D$ of prime order $q=2d-1$, we also use a quaternionic analogue of a permutation
matrix, $T$, to shuffle the clock's phases between coordinates: it satisfies $TDT^{-1}=D^g$ for a
primitive root $g$ mod $q$, and inserts a factor of $j$ wherever a phase has to change sign. This
lets us generate all but one of the seeds from a single vector, $x, Tx, \dots, T^{d-2}x$, plus one
extra seed $y$. For $d=4$, the whole problem comes down to just two unknown vectors: $x$ and $y$.

**Theorem.** Let $\zeta=e^{2\pi i/7}$ and

$$D=\operatorname{diag}(1,\zeta,\zeta^2,\zeta^3),$$

acting on the left. Let $T$ be the monomial matrix, also acting on the left,

$$T=\begin{pmatrix} i&0&0&0\\ 0&0&0&1\\ 0&j&0&0\\ 0&0&1&0\end{pmatrix},$$

satisfying $TDT^{-1}=D^3$. Take the two seeds

$$x=\bigl(1+i,\ 0,\ 1-k,\ 1-k\bigr)^T,\qquad y=\bigl(0,\ 1-k,\ -1+k,\ i-j\bigr)^T.$$

Then the 28 vectors

$$D^m x,\qquad D^m Tx,\qquad D^m T^2x,\qquad D^m y\qquad(m=0,1,\dots,6)$$

all have $\vert v\vert^2=6$, and every pair satisfies $\vert\langle v,w\rangle\vert^2=8$. After
normalizing, every squared overlap is $8/36=2/9$, so their lines form a tight simplex in
$\mathbb{HP}^3$.

Written out, the four seeds are:

<div class="hp2-table-wrap">
<table class="hp2-table">
<thead>
<tr><th>Seed</th><th class="num">$\vert0\rangle$</th><th class="num">$\vert1\rangle$</th><th class="num">$\vert2\rangle$</th><th class="num">$\vert3\rangle$</th></tr>
</thead>
<tbody>
<tr><td class="label">$x$</td><td class="num">$1+i$</td><td class="num">$0$</td><td class="num">$1-k$</td><td class="num">$1-k$</td></tr>
<tr><td class="label">$Tx$</td><td class="num">$-1+i$</td><td class="num">$1-k$</td><td class="num">$0$</td><td class="num">$1-k$</td></tr>
<tr><td class="label">$T^2x$</td><td class="num">$-1-i$</td><td class="num">$1-k$</td><td class="num">$j-i$</td><td class="num">$0$</td></tr>
<tr><td class="label">$y$</td><td class="num">$0$</td><td class="num">$1-k$</td><td class="num">$-1+k$</td><td class="num">$i-j$</td></tr>
</tbody>
</table>
</div>

Every nonzero entry is a quaternion of norm $2$.

<figure markdown="1">
   <img src="hp3_figure.png" class='large' alt="Seed weights and the overlap matrix of the 28 lines in the quaternionic projective space HP^3">
   <figcaption><b>The configuration at a glance.</b> (a) The weight $\vert\langle k\vert v\rangle\vert^2$
   of each seed on each basis state: every seed misses exactly one basis state and spreads the
   rest evenly. (b) The squared overlaps of all 28 lines, grouped into the four orbits under $D$.
   Every off-diagonal entry is exactly $2/9$.</figcaption>
</figure>

## 3. Selecting the seeds




The same dephasing trick from the [last post](/blog/2026_12_18_hp2_tight_simplex/) still applies: averaging each orbit over the clock pins down the weights each seed puts on the basis states. One solution is

$$p^{(s)}_k=\frac{1-\gamma}{d}+\gamma\,\delta_{sk},\qquad \gamma=\pm\frac{1}{\sqrt{2d+1}}.$$

For $d=4$ we have $\sqrt{2d+1}=3$, which is *rational*. Taking the minus sign gives weights
$1/3$ and $0$, exactly the pattern in panel (a) above. I do wonder if this is related to, why $\mathbb{HP}^3$ admits
integer coordinates, the next dimension with $2d+1$ being a perfect square is $d=12$.)

**The search.** With $D$ and $T$ in place, a numerical search finds solutions quickly. Building
the full symmetry into the equations shrinks the problem to a handful of unknowns, and scanning
that small system turned up a branch which, in suitable coordinates, has the integer form above.
That form was then checked exactly.

## 4. A potential visualization language for these solutions

I've been brainstorming since the last post to find a more intuitive way of visualizing the construction.
Below I have a figure showing the clock and base-vectors for the $\mathbb{HP}^2$ and $\mathbb{HP}^3$ constructions.
(I use the word "base" here because it's the seed vectors for $\mathbb{HP}^2$ and $T^s x$ for $\mathbb{HP}^3$).
The idea is borrowed from qubits: a quaternion $q=z+wj$ is a pair of complex amplitudes, just like
a qubit $z\vert0\rangle+w\vert1\rangle$, so each entry can be drawn as two amplitude dials.

<figure markdown="1">
   <img src="symmetry_matrices_compact.png" class='large' alt="The clock D and the seed vectors of the HP^2 and HP^3 constructions, drawn as dials">
   <figcaption><b>The two constructions side by side.</b> Every quaternion $q=z+wj$ is drawn as two
   dials: the left one is $z$, the right one is $w$. The arrow shows the phase, and the radius of
   the shaded disk shows the modulus.
   (a, b) $\mathbb{HP}^2$: the clock $D$ and the three seeds. (c, d) $\mathbb{HP}^3$: the clock
   $D$ and the four seeds. Going from $x$ to $Tx$ to $T^2x$, the $i$ in $T$ turns a dial by
   $90^\circ$ and the $j$ swaps the two dials.</figcaption>
</figure>

## 5. Verification

The theorem is a finite computation, so it can be checked exactly:

<div class="hp2-table-wrap">
<table class="hp2-table">
<thead>
<tr><th>Check</th><th>Method</th><th>Result</th></tr>
</thead>
<tbody>
<tr><td class="label">Exact certificate</td><td>integer arithmetic in $\mathbb Z[\zeta_{28}]$, all $378$ pairs</td><td>every $\vert\langle v,w\rangle\vert^2$ equals $8$</td></tr>
<tr><td class="label">Independent exact check</td><td>separate code; $\zeta_7$ and $i$ as separate algebraic symbols</td><td>every pair equals $8$, every norm equals $6$</td></tr>
<tr><td class="label">High precision</td><td>Hamilton products at 60 digits</td><td>error below $10^{-60}$</td></tr>
<tr><td class="label">Tight frame</td><td>exact</td><td>$\sum_v \vert v\rangle\langle v\vert=42\,I$</td></tr>
<tr><td class="label">Negative control</td><td>flip one sign in $y$</td><td>$105$ of $378$ pairs fail, as they should</td></tr>
</tbody>
</table>
</div>

The independent check is short enough to include in full; see the [appendix](#appendix-checking-the-solution-in-python).

## 6. Scope

- This is **one** explicit configuration. I have not classified all tight simplices in
  $\mathbb{HP}^3$; I have found a few families (4D and 1D ones), not in this post, I'll
  leave this for the paper.
- **Update:** there is now also an explicit 27-point tight simplex in the octonionic projective
  plane $\mathbb{OP}^2$; see the [next post](/blog/2026_12_22_op2_tight_simplex/).

## References

1. H. Cohn, A. Kumar, G. Minton, *Optimal simplices and codes in projective spaces*,
   Geom. Topol. 20 (2016); [arXiv:1308.3188](https://arxiv.org/abs/1308.3188). See Table 4.2.
2. S. Waldron, *Tight frames over the quaternions and equiangular lines*;
   [arXiv:2006.06126](https://arxiv.org/abs/2006.06126).
3. J. W. Iverson, E. J. King, D. G. Mixon, *A note on tight projective 2-designs*;
   [arXiv:2101.11756](https://arxiv.org/abs/2101.11756).

## Appendix: checking the solution in Python

This script builds all 28 vectors from the seeds in the table above and checks them twice: at 60
digits with Hamilton products, and exactly with SymPy, treating $\zeta_7$ and $i$ as symbols
subject only to their defining relations. It needs `mpmath` and `sympy`, and takes about ten
seconds.

```python
"""Check the integer-seed 28-line configuration in HP^3, two ways:

  * numerically, with 4-component Hamilton products at 60 digits;
  * exactly, encoding zeta_7 and i as algebraic symbols
    (relations Phi_7(t) = 0 and I^2 = -1).
"""

import itertools

import mpmath as mp
import sympy as sp

# The four seeds as 4-component quaternions (1, i, j, k), from the table in section 2.
X = [(1, 1, 0, 0), (0, 0, 0, 0), (1, 0, 0, -1), (1, 0, 0, -1)]
TX = [(-1, 1, 0, 0), (1, 0, 0, -1), (0, 0, 0, 0), (1, 0, 0, -1)]
T2X = [(-1, -1, 0, 0), (1, 0, 0, -1), (0, -1, 1, 0), (0, 0, 0, 0)]
Y = [(0, 0, 0, 0), (1, 0, 0, -1), (-1, 0, 0, 1), (0, 1, -1, 0)]
SEEDS = [X, TX, T2X, Y]


def ham(a, b):
    a0, a1, a2, a3 = a
    b0, b1, b2, b3 = b
    return (a0*b0 - a1*b1 - a2*b2 - a3*b3, a0*b1 + a1*b0 + a2*b3 - a3*b2,
            a0*b2 - a1*b3 + a2*b0 + a3*b1, a0*b3 + a1*b2 - a2*b1 + a3*b0)


def numeric():
    mp.mp.dps = 60
    pts = []
    for s in SEEDS:
        for m in range(7):
            v = []
            for k, qv in enumerate(s):
                ang = 2 * mp.pi * k * m / 7
                v.append(ham((mp.cos(ang), mp.sin(ang), 0, 0), tuple(mp.mpf(c) for c in qv)))
            pts.append(v)
    norms = [sum(c * c for qv in v for c in qv) for v in pts]

    def inner(v, w):
        acc = [mp.mpf(0)] * 4
        for a, b in zip(v, w):
            p = ham((a[0], -a[1], -a[2], -a[3]), b)
            acc = [s + t for s, t in zip(acc, p)]
        return sum(c * c for c in acc)

    ovs = [inner(v, w) / (norms[i] * norms[j]) for (i, v), (j, w) in itertools.combinations(enumerate(pts), 2)]
    print(f"numeric: {len(pts)} vectors, norms all {mp.nstr(norms[0], 5)} (spread {mp.nstr(max(norms) - min(norms), 3)})")
    print(f"numeric: {len(ovs)} pairs, max |overlap - 2/9| = {mp.nstr(max(abs(o - mp.mpf(2) / 9) for o in ovs), 3)}")
    return len(pts), len(ovs)


def exact():
    t, I = sp.symbols("t I")
    G = sp.groebner([sum(t**k for k in range(7)), I**2 + 1], t, I, order="lex")

    def red(e):
        return G.reduce(sp.expand(e))[1]

    def conj(e):
        return sp.expand(sp.sympify(e).subs({t: t**6, I: -I}, simultaneous=True))

    # quaternion as (z, w) with z = a + b I, w = c + d I  (q = z + w j)
    def as_zw(qv):
        a, b, c, d = qv
        return (a + b * I, c + d * I)

    def mul(p, q):
        (z1, w1), (z2, w2) = p, q
        return (z1 * z2 - w1 * conj(w2), z1 * w2 + w1 * conj(z2))

    pts = []
    for s in SEEDS:
        for m in range(7):
            # left multiplication by zeta^{km} (a complex number) on z + w j gives zeta^{km} z + zeta^{km} w j
            pts.append([(red(t**(k * m) * z), red(t**(k * m) * w)) for k, (z, w) in enumerate(map(as_zw, s))])

    def inner(v, w):
        terms = [mul((conj(a[0]), -a[1]), b) for a, b in zip(v, w)]
        return (red(sum(x[0] for x in terms)), red(sum(x[1] for x in terms)))

    def norm2(q):
        z, w = q
        return red(z * conj(z) + w * conj(w))

    assert all(red(sum(norm2(qv) for qv in v)) == 6 for v in pts), "norm"
    bad = 0
    for v, w in itertools.combinations(pts, 2):
        if norm2(inner(v, w)) != 8:
            bad += 1
    print(f"exact:   all 28 norms^2 = 6; pairs with |<v,w>|^2 != 8: {bad} of 378")
    return bad


if __name__ == "__main__":
    numeric()
    assert exact() == 0
    print("INDEPENDENT CHECK PASSED: 28 lines in HP^3, all squared overlaps exactly 8/36 = 2/9")
```

Expected output:

```text
numeric: 28 vectors, norms all 6.0 (spread 1.24e-60)
numeric: 378 pairs, max |overlap - 2/9| = 5.64e-61
exact:   all 28 norms^2 = 6; pairs with |<v,w>|^2 != 8: 0 of 378
INDEPENDENT CHECK PASSED: 28 lines in HP^3, all squared overlaps exactly 8/36 = 2/9
```
