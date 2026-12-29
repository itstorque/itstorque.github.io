---
layout: blog_post
title: "Superposition beyond packing"
date: "2026/12/28"
emoji: 📐
summary:
    We often think of superposition as a packing problem, with interference being the cost of fitting more features into a limited number of dimensions. A small toy model demonstrates how overlap between features can itself encode information about how to interpret them.
share_title: "Superposition beyond packing"
share_description: "We often think of superposition as a packing problem, with interference being the cost of fitting more features into a limited number of dimensions. A small toy model demonstrates how overlap between features can itself encode information about how to interpret them."
post_published: true
---

> **TL;DR.** A representation can be worse according to a probe precisely because it contains information that the probe takes for granted.
>
> In this Gaussian toy model, overlap between simultaneously active features can improve full input
> reconstruction **if and only if the decoder is missing the identity of the active pair more than half
> the time**. The overlap makes the individual values harder to estimate but helps the decoder infer
> which features they belong to.
>
> For mechanistic interpretability, a probe given the pair label misses this benefit. A sparse
> autoencoder can also preserve that information without isolating it in a single latent.

My impression of the current understanding of superposition in LLMs is that it is primarily a packing problem (at least I did a few months ago...). If each feature corresponds
to a direction in activation space, a network with more features than dimensions has to use some
non-orthogonal directions. In this picture, interference is the price of fitting more features into
the same space.

The example below changed how I think about this by demonstrating that **the overlap between feature directions
can itself carry information about how to decode the activations.** I suspect this is a useful framing, especially when coupling it to when we think about [computation in superposition](https://arxiv.org/abs/2408.05451).

Suppose we want to represent four features in two dimensions. Exactly one of two pairs is active on each
example: either features 1 and 2 or features 3 and 4. A natural choice of encoder is

$$
W=\begin{pmatrix}
1&0&1&0\\
0&1&0&1
\end{pmatrix}.
$$

The two pairs share a basis, but the features within each pair are orthogonal. This preserves the two
active values exactly and discards the identity of the active pair. Both $(a,b,0,0)$ and $(0,0,a,b)$
map to $(a,b)$.

Given $(a,b)$ and the identity of the active pair, a probe can reconstruct the original input
perfectly. A subsequent layer receiving only $(a,b)$ cannot distinguish the two inputs.

The matrix already fits four features into two dimensions without any overlap *within* either active
pair. Making those two directions less orthogonal introduces interference we could have avoided.
In return, the decoder gains evidence about whether $a$ belongs in the first entry or the third.
A probe given the pair label measures the cost but misses the benefit.

In [*Toy Models of Superposition*](https://transformer-circuits.pub/2022/toy_model/index.html),
Elhage et al. trained small networks to reconstruct sparse inputs and studied how the geometry of the
learned representations varied with feature sparsity and importance.

Keeping the input distribution fixed, we can vary what the decoder has to reconstruct. In one experiment,
the decoder received a noisy representation on every example but a label identifying the active pair
on only 10% of examples. When the task was to recover the two values alone, the mean absolute dot product within a pair was
$0.004$. Requiring the network to reconstruct the full input increased that mean to $0.726$.
The overlap itself helped the decoder infer which pair was active.

<figure>
  <img src="assets/overlap/geometry.svg" style="width: 100%" alt="Coincident circular Gaussian contours become a horizontal and a vertical ellipse when the two pairs are given opposite signed overlaps."/>
  <figcaption>Density contours of the representation conditional on the active pair. On the right, both (3, 0) and (−3, 0) favour the first pair. The covariance over the full dataset is identical in the two plots.</figcaption>
</figure>

## Two reconstruction tasks

Let $Z=(Z_1,Z_2)$ be the two nonzero entries of the input, drawn independently from $\mathcal N(0,1)$.
Let $C=+1$ indicate that the first pair is active and $C=-1$ the second. Both are equally likely and
independent of $Z$. Splitting the columns of $W$ into two $2\times 2$ matrices $W_+$ and $W_-$, our hidden representation is

$$
H=W_C Z+N,\qquad N\sim\mathcal N(0,\operatorname{Id}_2).
$$

The noise $N$ is independent of $Z$ and $C$. Constraining each column of $W$ to have unit norm prevents
the encoder from reducing the effect of the noise simply by scaling up the signal.

The decoder observes $H$ and a label identifying the active pair. With probability $p$, the label is
erased independently of the input and the noise. The encoder does not observe the erasure.

Consider two reconstruction tasks:

1. Recover the two values $Z_1$ and $Z_2$.
2. Recover the original four-dimensional input.

For the first task, the original matrix is optimal even at $p=1$. For the second, the decoder also needs
to determine which entries should be zero. One might try rotating the second pair relative to the first.
But an isotropic Gaussian is invariant under rotations, so as long as both pairs are orthonormal,
the distribution of $H$ is the same for either pair.

We can now interpolate between the tasks, by assigning each pair a unit vector $u_C$ and writing the target as
a tensor product of context and content with an interpolation factor $\lambda$:

$$
Y_\lambda=u_C\otimes Z,\qquad
u_C=\begin{pmatrix}
\sqrt{1-\lambda/2}\\
C\sqrt{\lambda/2}
\end{pmatrix},
\qquad 0\leq\lambda\leq1.
$$

For $u_C=(a,b)^\top$, the tensor product simply gives the two blocks $(aZ,bZ)$. Varying $\lambda$
changes the angle between the context vectors while keeping $\lVert Y_\lambda\rVert^2=\lVert Z\rVert^2$ fixed:

$$
\langle u_+,u_-\rangle=1-\lambda.
$$

At $\lambda=0$, the context vectors coincide. Both pairs give the same target $(Z,0)$, so only the
values matter. At $\lambda=1$, the context vectors are orthogonal. In the basis $(u_+,u_-)$, the
target is then $(Z,0)$ for the first pair and $(0,Z)$ for the second. This change of basis preserves
mean squared error (MSE), so the second task is equivalent to reconstructing the full input.

We can now vary the probability of the context missing ($p$) independently of how much the task depends on it ($\lambda$).

## Encoding context in a covariance matrix

Consider the following parametrization, where $c=\pm1$ and $0\leq g\leq1$:

$$
W_c=\begin{pmatrix}\sqrt{1+cg}&0\\0&\sqrt{1-cg}\end{pmatrix}
\frac{1}{\sqrt 2}\begin{pmatrix}1&1\\1&-1\end{pmatrix}.
$$

Both columns have unit norm, but their dot product is $cg$. The two pairs therefore have the same
amount of overlap with opposite signs. The covariance matrix of $H$ given $C=c$ is

$$
\Sigma_c=W_c W_c^\top+\operatorname{Id}_2=
\begin{pmatrix}2+cg&0\\0&2-cg\end{pmatrix}.
$$

The first figure illustrates this effect, increasing $g$ stretches one distribution horizontally and the
other vertically. Since the two covariance matrices have the same determinant, the log odds simplify to

$$
\log\frac{\Pr(C=+1\mid h)}{\Pr(C=-1\mid h)}
=\frac{g}{4-g^2}\left(h_1^2-h_2^2\right).
$$

For example, with $g=0.8$, the posterior probability that the first pair was active is about 89% at
$h=(3,0)$ and 11% at $h=(0,3)$. The same two coordinates now provide information about both the
values of the features and their identities.

The cost of encoding this information is easiest to see when the decoder knows the active pair.
The posterior covariance of $Z$ given $H,C=c$ is $(\operatorname{Id}_2+W_c^\top W_c)^{-1}$. Its trace gives the
lowest achievable MSE:

$$
D=\frac{1}{2+g}+\frac{1}{2-g}
=1+\frac{g^2}{4-g^2}.
$$

The two diagonal entries of the posterior covariance are equal. Increasing $g$ therefore makes
both feature values harder to estimate, even when the decoder knows which features they are.

## The cost of ambiguity

For a given encoder, let $m_c(h)=\mathbb E\left[Y\mid H=h,C=c\right]$ and $m(h)=\mathbb E\left[Y\mid H=h\right]$.
Adding and subtracting $m_C(H)$ in the error when the context is missing gives

$$
\begin{aligned}
\mathbb E\left[\|Y-m(H)\|^2\right]
&=\underbrace{\mathbb E\left[\|Y-m_C(H)\|^2\right]}_{D}\\
&\quad+\underbrace{\mathbb E\left[\|m_C(H)-m(H)\|^2\right]}_{A}.
\end{aligned}
$$

The cross term vanishes since the conditional mean of $Y-m_C(H)$ given $H,C$ is zero.
The first term, $D$, is the error when the context is known. The second, $A$, is the additional error
due to ambiguity about the context. Writing $\pi=\Pr(C=+1\mid h)$, the contribution to $A$ at $h$ is

$$
\pi(1-\pi)\|m_+(h)-m_-(h)\|^2.
$$

Even at $\pi=1/2$, uncertainty about the active pair costs nothing if the two predictors agree.
This is why the mutual information between $C$ and $H$ alone cannot tell us how useful the context is
for a particular task.

Let $G$ be the excess error of the fitted decoder over the optimal (Bayes) decoder with the same inputs.
Since the label is erased independently with probability $p$, the total loss is

$$
\boxed{\mathcal R=D+pA+G.}
$$

For the original matrix, $D=1$ and $A=\lambda/2$, so the reference error with optimal decoding is
$\mathcal R_0=1+p\lambda/2$. Expanding the Bayes error for the parametrization above about $g=0$ gives

$$
\mathcal R_{\rm Bayes}-\mathcal R_0
=\frac{g^2}{4}(1-2p\lambda)+O(g^4).
$$

At $\lambda=1$, the increase in error when the context is known exactly matches the reduction in error
when it is missing, to second order in $g$. A small amount of overlap therefore improves reconstruction
when the context is missing more than half the time!

### A threshold for all unit-column encoders

The expansion only describes small perturbations within a family of encoders whose two dot products
are equal and opposite. We can generalize this to an arbitrary $2\times4$ matrix by reparameterizing them using $g_+$ and $g_-$, with $\Delta$ being the additional error given the context:

$$
\Delta=D-1=\frac{1}{2}\sum_{c=\pm1}\frac{g_c^2}{4-g_c^2}.
$$

Without the pair label, the error in reconstructing the full input is at
least $3/2-\Delta+2\Delta^2/15$. For the two values alone, the error is at least $1+\Delta$, since this
is the minimum even with the label. The missing-context risk for the interpolated target is the weighted
average of these two risks, with weight $\lambda$ on full reconstruction. Combining the bounds gives

$$
\mathcal R_{\rm Bayes}-\mathcal R_0
\geq(1-2p\lambda)\Delta+\frac{2p\lambda}{15}\Delta^2.
$$

> For this Gaussian model, a strictly better encoder than the matched orthogonal reference exists if and only if
> $p\lambda>1/2$. **Every** strict improvement comes at the expense of worse recovery given the correct context.

Substituting $\lambda=1-\langle u_+,u_-\rangle$ gives a geometric interpretation of the threshold:

$$
p\bigl(1-\langle u_+,u_-\rangle\bigr)>\frac12.
$$

As the angle between the context vectors increases, attributing a value to the wrong pair becomes
increasingly costly. At some point, sacrificing precision in the representation of the values becomes
worthwhile if it allows the decoder to better distinguish their contexts.

At the critical value $p\lambda=1/2$, the linear term in $\Delta$ vanishes, but the positive quadratic
term ensures that any within-pair overlap remains detrimental. Above this threshold, we have established
that a better representation exists, but not that gradient descent will find it.

## Learning overlap by gradient descent

Each unit column of $W$ is specified by a single angle. The decoder is a
24-unit tanh MLP with an affine skip connection. Its inputs are the two entries of $H$ and either
$C$ or a zero.

Minibatch SGD jointly optimized the four angles and the decoder weights for 30,000 steps, using 64
fresh examples per step. The only objective was to minimize the squared error in predicting $Y_\lambda$.

<figure>
  <img src="assets/overlap/sweep.svg" style="width: 100%" alt="At 90% erasure, improvement is possible above lambda 0.556. Mean trained gain is still negative at 0.65 and positive at 0.75."/>
  <figcaption>Reduction in MSE relative to the matched orthogonal solution at $p=0.9$. The dashed curve shows the best result under optimal decoding over a grid of $g$ values spaced 0.002 apart. The solid curve connects the means of 16 trained networks at each value of $\lambda$. Positive values indicate an improvement.</figcaption>
</figure>

At $p=0.9,\lambda=1$, all 16 networks outperformed the optimally decoded orthogonal reference. The mean
MSE was 1.4115, compared with 1.4500 for the reference. Keeping $p=0.9$ but setting $\lambda=0$ reduced
the mean absolute dot product from 0.726 to 0.004.

Keeping both within-pair dot products fixed, we can vary the relative orientation of the two ellipses.
Rotating the last two columns of each learned $W$ together until the major axes align makes the pairs
harder to distinguish. To avoid penalizing the trained MLP for an unfamiliar rotation,
we use the optimal decoder for each representation.

<style>
.overlap-results {
  margin: 1.6em auto;
  overflow-x: auto;
  border: 1px solid var(--c-elem-bg-pop, #ccc);
  border-radius: 14px;
}
.overlap-results table {
  display: table;
  width: 100%;
  border-collapse: collapse;
  font-size: 0.95em;
  font-variant-numeric: tabular-nums;
  line-height: 1.4;
}
.overlap-results th, .overlap-results td { padding: 0.75em 1em; text-align: right; }
.overlap-results thead th:first-child,
.overlap-results tbody:only-of-type th,
.overlap-results th[scope="rowgroup"] { text-align: left; }
.overlap-results thead {
  text-wrap: balance;
  background: var(--c-elem-bg-dull, #f6f6f6);
  border-bottom: 2px solid var(--c-pop, currentColor);
}
.overlap-results tbody th { font-weight: 500; }
.overlap-results tbody tr + tr { border-top: 1px solid var(--c-elem-bg-pop, #ccc); }
.overlap-results tbody + tbody { border-top: 2px solid var(--c-elem-bg-pop, #ccc); }
.overlap-results td { white-space: nowrap; }
.overlap-results strong {
  padding: 0.15em 0.35em;
  margin-inline: -0.35em;
  border-radius: 5px;
  background: color-mix(in srgb, var(--c-pop, currentColor) 16%, transparent);
}
@media (max-width: 600px) {
  .overlap-results table { font-size: 0.83em; }
  .overlap-results th, .overlap-results td { padding: 0.65em 0.4em; }
}
</style>

<div class="overlap-results">
  <table aria-label="Effect of aligning the ellipses">
    <thead>
      <tr><th scope="col">Metric</th><th scope="col">Original</th><th scope="col">Rotated</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">MSE given $C$</th><td>1.15178</td><td>1.15178</td></tr>
      <tr><th scope="row">MSE without $C$</th><td>1.43530</td><td>1.57588</td></tr>
      <tr><th scope="row">$I(C;H)$ in bits</th><td>0.09133</td><td>0.000003</td></tr>
    </tbody>
  </table>
</div>

Aligning the ellipses removed almost all information about the active pair. A probe given the pair
label would report exactly the same error before and after the rotation. Without the label, the
error rose from 1.43530 to 1.57588.

### The gap between trained and optimal decoding

Just above $\lambda=5/9$ in the plot, a better representation exists, yet the trained networks
still perform worse on average than the reference. To isolate the contribution of the decoder,
we can replace it with the Bayes decoder while keeping the four learned angles fixed.
The figure shows this comparison in a follow-up experiment at $p=0.95$ and $\lambda\simeq0.6158$.

<figure>
  <img src="assets/overlap/readout.svg" style="width: 100%" alt="With the same 16 encoders, 15 beat the reference under optimal decoding, 1 with the original network, 10 with a 128k-sample readout refit and 13 with a population refit."/>
  <figcaption>Each column corresponds to one random seed. The last two rows keep the encoder and hidden layer fixed and refit only the linear output and skip weights. The first refit uses 128,000 additional examples; the second uses numerical integration to solve the population least squares problem.</figcaption>
</figure>

Of the 16 learned encoders, **15 outperformed the reference with optimal decoding, but only one did so
with its trained decoder**. The mean improvement available under optimal decoding was tiny: 0.00120 in MSE.

Refitting only the output and skip weights on additional examples raised the count from 1 to 10.
Near the threshold, even a small error in reading out the representation can obscure the benefit of
overlap. The appendix gives an example of the correction the decoder needs to learn.

## Encoding context without overlap

Rotating one orthogonal pair relative to the other has no effect on an isotropic Gaussian.
The same rotation becomes useful if we replace the two Gaussian values with independent random
signs, each equally likely to be $+1$ or $-1$.

<figure>
  <img src="assets/overlap/squares.svg" style="width: 100%" alt="The two pairs give the same four corners of a square until one square is rotated by 45 degrees, interleaving the eight possible inputs."/>
  <figcaption>The eight possible inputs projected into two dimensions before adding noise. On the left they map to four distinct points. On the right, rotating the last two columns of $W$ together by 45 degrees separates all eight points.</figcaption>
</figure>

The means, covariance matrix and probabilities of co-activation are unchanged. But we are now
rotating a square rather than a circle. The angle of the observation gives the decoder information
about the active pair, even though the features within each pair remain orthogonal.

With noise variance 0.25, the rotation reduced the optimal MSE without the label from 1.0686 to
0.7738. Given the label, the decoder can undo the rotation, so the error stayed at 0.1372.

In the Gaussian example, a probe given the label penalizes the encoder for making the pairs
distinguishable. Here it reports a tie. In both cases it misses the benefit for exactly the same reason.

## A reversal in the probe's ranking

In one dimension, we can isolate the trade-off between value and context without reference to angles.
Let $Z$ and $C$ be independent fair signs. The task is always to predict $(Z,CZ)/\sqrt{2}$ from
a single noisy scalar $H=e(Z,C)+N$, with $N$ independent Gaussian noise. As before, the decoder
also receives $C$ with probability $1-p$.

There are only four possible inputs. Under the constraints of zero mean and unit average power,
every scalar encoder has the form

$$
e(Z,C)=aZ+bC+dCZ,\qquad a^2+b^2+d^2=1.
$$

The first two rows below show what happens when we change only how often the label is available
during training. When the label is reliable, almost all the signal goes towards separating $Z=-1$
from $Z=+1$. When the label is usually missing, the encoder shifts the midpoint of the two values
according to $C$. With a fixed power budget, that leaves less room to separate the values themselves.

<figure>
  <img src="assets/overlap/scalar.svg" style="width: 100%" alt="Three scalar encoders. A reliable cue gives levels near plus and minus one. With a missing cue, one encoder shifts the midpoint by context and another changes the spacing."/>
  <figcaption>Each row is a trained encoder before adding noise of standard deviation 0.35. For each context the left and right marks correspond to $Z=-1$ and $+1$. The first two simulations use the same seed.</figcaption>
</figure>

The third row shows a different solution. Instead of shifting the midpoint via $bC$, the encoder
changes the spacing via $dCZ$. The magnitude of the signal now provides evidence about the context.

Keeping the trained encoders and the prediction target fixed, we can evaluate each representation
twice. An optimal probe given $C$ has error $D$. An optimal probe without $C$ has error $D+A$.
The table reports the mean squared errors over 16 seeds at each noise level.

<div class="overlap-results">
  <table aria-label="Probe mean squared error by noise level and label availability during training">
    <thead>
      <tr>
        <th scope="col">Noise SD</th>
        <th scope="col">Label shown in training</th>
        <th scope="col">MSE given $C$</th>
        <th scope="col">MSE without $C$</th>
      </tr>
    </thead>
    <tbody>
      <tr><th scope="rowgroup" rowspan="2">0.35</th><th scope="row">95%</th><td><strong>0.0070</strong></td><td>0.4592</td></tr>
      <tr><th scope="row">5%</th><td>0.0233</td><td><strong>0.2213</strong></td></tr>
    </tbody>
    <tbody>
      <tr><th scope="rowgroup" rowspan="2">0.70</th><th scope="row">95%</th><td><strong>0.2251</strong></td><td>0.6125</td></tr>
      <tr><th scope="row">5%</th><td>0.2897</td><td><strong>0.5716</strong></td></tr>
    </tbody>
  </table>
</div>

**Withholding the label reversed the ranking in all 32 paired comparisons.** At the lower noise level,
the encoder trained with infrequent labels had $3.3$ times the error when the probe knew $C$,
but less than half the error when it did not.

The same comparison holds for the trained networks at the lower noise level. With the label
available on 5% of test examples, the networks trained with frequent labels had a mean MSE of
0.458, compared with 0.230 for those trained with infrequent labels.

## The information we give a probe

I looked for the same trade-off in small single-block transformers, comparing models trained on
retrieval alone with those trained on both retrieval and summation. The prediction was that the attention output
of the retrieval models would reveal more about the query, make both values harder to recover jointly
given the query, and make the requested value easier to recover without it. All three effects appeared
in 11 of 16 paired runs, short of the prespecified 12, and in only 2 of 16 on unseen pairs. Whether
language models use the same mechanism remains an open question.

Return to the matrix at the beginning of the post. Both $(a,b,0,0)$ and $(0,0,a,b)$ map to $(a,b)$.
Suppose we fit two probes to reconstruct the full input, one on examples where the first pair is
active and one on examples where the second pair is active. Neither probe needs the pair label as
an explicit input.

**We have already supplied the label by choosing which probe to use.**

Even after adding noise, no unit-column encoder in the Gaussian model can improve on the original
matrix under this evaluation. Yet the next layer cannot tell from that representation whether $a$
belongs in the first entry or the third. The network learnt to make the features less orthogonal
because it could afford to be a little less precise about the value of $a$ in exchange for knowing
more about where it belongs.

## Context in the relationships between SAE latents

Suppose instead that we fit a sparse autoencoder (SAE) to $H$ and look for a latent that identifies
the active pair. In the same Gaussian model, we can construct an SAE that reconstructs $H$ exactly
even though **no individual latent contains any information about the active pair**.

Instead of measuring along the axes of the ellipses in the first figure, take the two directions
at $45^\circ$ to those axes:

$$
U=\frac{H_1+H_2}{\sqrt{2}},\qquad V=\frac{H_1-H_2}{\sqrt{2}}.
$$

In these coordinates, the conditional covariance becomes

$$
\operatorname{Cov}\left((U,V)\mid C=c\right)=
\begin{pmatrix}2&cg\\cg&2\end{pmatrix}.
$$

Both $U$ and $V$ have distribution $\mathcal N(0,2)$ under either context. What changes is the sign
of their correlation. For $g>0$, values of the same sign favour the first pair and values of opposite
signs favour the second.

Now use four ReLU latents to encode the positive and negative parts of each coordinate:

$$
F=(U_+,(-U)_+,V_+,(-V)_+),\qquad x_+=\max(0,x).
$$

Almost surely, exactly two latents are active. A linear decoder recovers $U=F_1-F_2$ and
$V=F_3-F_4$, then inverts the change of basis to recover $H$. Each latent depends on just one
coordinate, so for $g>0$,

$$
I(C;F_i)=0\quad\text{for every }i,\qquad I(C;F)=I(C;H)>0.
$$

This gives us a concrete example of what an interpretation based on individual latents could miss.
The quantity in the decoder's log odds is

$$
H_1^2-H_2^2=2UV=2(F_1-F_2)(F_3-F_4).
$$

For example, $F_1$ firing alongside $F_3$ favours the first pair, whereas $F_1$ firing alongside
$F_4$ favours the second. Observing $F_1$ alone tells us nothing about the pair, even with a
nonlinear probe. **The evidence lies in which latents fire together.**

The original matrix and the learned encoder both represent four features in two dimensions.
The difference is what the decoder can infer from those two numbers. In the Gaussian model, the
decoder has a linear estimate for each possible pair. The same activations that determine the two
estimates also tell the decoder how much weight to give each one.

---

## Appendix: The cubic correction

When the active pair is known, the optimal prediction is linear in $h$:

$$
m_c(h)=u_c\otimes\left(W_c^\top\Sigma_c^{-1}h\right).
$$

When the label is missing, the decoder averages the two predictions with weights $\pi$ and $1-\pi$.
For the encoder with overlaps $+g$ and $-g$, the log odds are
$L(h)=g(h_1^2-h_2^2)/(4-g^2)$. Expanding $\pi=1/(1+e^{-L})$ about $L=0$ gives
$\pi=1/2+L/4+O(L^3)$. Keeping the first two terms gives the decoder

$$
\widehat m(h)=\frac{m_+(h)+m_-(h)}{2}
+\frac{L(h)}{4}\left(m_+(h)-m_-(h)\right).
$$

The correction is cubic in $h$: it multiplies the quadratic evidence for one pair over the other
by the linear difference between their predictions. Since $L(h)$ is of order $g$ for fixed $h$,
this decoder matches the optimal prediction to first order at $g=0$. When the label is available,
the decoder simply uses $m_c(h)$, so no correction is needed.

### The effect of restricting the decoder

Suppose the decoder is optimal at $g=0$. Let $b$ be the derivative of the optimal prediction with
respect to $g$ at a fixed input, and $P$ the orthogonal projection onto the space of first-order
output changes achievable by varying the decoder parameters. The fraction of the squared change
accessible to the decoder is

$$
\eta=\frac{\|Pb\|^2}{\|b\|^2}.
$$

The norm averages over examples with and without the context. Set $\eta=0$ if $b=0$.
Optimizing over the first-order change in decoder parameters gives the curvature of the risk:

$$
\kappa=\frac{2-p\lambda(1+3\eta)}{4}.
$$

For $\eta=1$ we recover the original threshold. Applying the same cubic correction to all examples
also perturbs the predictions when the context is known. In this restricted model, negative curvature
requires $p\lambda(1+p)>1$. This calculation assumes a calibrated decoder and does not estimate
$\eta$ for the trained MLPs above.

### Related work

The [classic setting of missing side information](https://doi.org/10.1109/TIT.1985.1057103) is related.
The question here is when additional overlap within an active pair is advantageous, rather than how many
independent [computations can be implemented in superposition](https://arxiv.org/abs/2408.05451).
