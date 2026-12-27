---
title: "Characterizing Resonances Universally: The Orthogonality Metric"
date: "2025/11/20"
emoji: 🎵
summary:
    Finding the resonance frequency, kappas and hybridization terms for arbitrary resonances.

share_title: "Characterizing Resonances Universally: The Orthogonality Metric"
share_description: "Extracting resonance frequency, linewidth (κ) and hybridization of any resonance from a ratio of S-matrix derivatives, using random-matrix scattering theory."
post_published: false
published: false
---

At the APS Global Summit 2025, I presented some of the work we are doing at Microsoft and specifically
some of the work I did on the readout, analysis and maths related to the publication 
[Interferometric Single-Shot Parity Measurement in an InAs-Al Hybrid Device](https://arxiv.org/abs/2401.09549)
in my talk [*Connecting Dispersive Gate Sensing Experiments to Theory*](https://archive.aps.org/smt/2025/mar-x35/12/).

<!-- One of the findings I made related to readout theory that I was most excited about was hidden on the third slide and 



/..... -->

**TODO: Add motivation**

In search of a more general solution for the geometry of systems exhibiting resonance,
we can make use of 

# A Microwave Resonator

**TODO: Add Microwave Resonator Discussion**

## Projections in Circuit Topologies

You can always project... The same topology will always smoothly perturb into the existing regime. Topology-editing operations 
can deviate the model out of space, but how can one talk about this? In general projecting shouldn't give new statistics, but what
about two hybridized resonators? Many resonators? Cavities in Series? It's generally non-trivial to extend a single model proof
beyond that.

# The General Resonance

Modelling an arbitrary resonance using the Scattering Equation from Random Matrix Theory (RMT), shown below
, provides a non-perturbative description of scattering in multichannel systems where the internal dynamics are chaotic (applying to both quantum and classical systems). 
This equation defines the 
$\mathbf{S}$-matrix, 
$\mathbf{S}(\omega)$, 
relating incoming and outgoing channel waves to the continuous energy $\omega$. The internal structure of the compound system is encapsulated by the Hamiltonian 
$\mathbf{H}_{0}$, whose matrix elements are typically drawn from an RMT ensemble like the **GOE** (Gaussian Orthogonal Ensemble), modeling the statistical properties of a chaotic system's energy levels. 
The crucial coupling between the discrete internal states and the open scattering channels is mediated by the rectangular 
$\mathbf{W}$ matrix. The presence of the term 
$i\pi \mathbf{W}\mathbf{W}^{\dagger}$ in the denominator acts as the level shift and width operator, accounting for the decay 
and energy modification of the internal resonances due to their coupling to the continuum, ensuring the unitarity of the 
$\mathbf{S}$-matrix and preserving the principles of flux conservation. This framework is essential for analyzing resonance phenomena in fields
ranging from nuclear physics to quantum transport. 

$$
\begin{align}
\mathbf{S}(\omega) = \mathbf{1} - 2\pi i \mathbf{W}^{\dagger} \frac{1}{\omega \mathbf{1} - \mathbf{H}_{0} + i\pi \mathbf{W}\mathbf{W}^{\dagger}} \mathbf{W} 
\label{eq:general_resonance}
\end{align}
$$

We will use this as the basis for extending the [Microwave Resonator Construction](#a-microwave-resonator) section to arbitrary resonances.
We will start by constructing a system with $N$ ports and $M$ internal resonances (we will refer to these as $(N, M)$-Systems), the couplings of the ports to the internal resonances are
described by the 
$M\times N$ matrix 
$\mathbf{W}$
(analogous to 
$\sim \sqrt{\kappa}$ 
of a resonator) and the internal processes themselves are defined by the 
$M\times M$ Hamiltonian Matrix 
$H_0$ that describes the closed
resonator system.

We also use the notation 
$$\mathbf{H}_{\mathrm{eff}} = \mathbf{H}_0 - i \pi \mathbf{W}\mathbf{W}^\dagger$$
to denote the effective Hamiltonian including the effect of coupling to the continuum, note that $\mathbf{H}_{\mathrm{eff}}$ (unlike $\mathbf{H}_0$) is non-hermitian due to the external coupling. This couples interactions happening in the internal system to dynamics outside of the system that couple back into it. An common example when engineering qubits is resonator backaction, but this can also be some form of resonator crosstalk outside of the inner-system boundary or interference paths set by delays from finite-lengths in our outer system.

Resonance in a system like this is defined as the poles of 
$\mathbf{S}(\omega)$, which are 
set by the eigenvalues of 
$\mathbf{H}_{\mathrm{eff}}$ in this construction. We can
compute these relatively cheaply, but are interested in mapping these poles
to an observable we can access in an experiment (e.g. voltage measured by a system $H_0$
coupled to a readout instrument $W$).

## The $(1, 1)$-System: Extending to Model-Independence

We start by constructing a system with 1 internal process and 1 readout port. This is the closest analogue to the [Microwave Resonator Construction](#a-microwave-resonator), where this treats the microwave resonator
as an arbitrary scatterrer independent of the exact functional form chosen earlier. We will purely rely on the poles/eigenvalues to define resonance,
without any reliance on the expected structure/lineshape of the resonances.

The resonance is indicated by the pole of the
$\mathbf{S}$-matrix, 
$\mathbf{S}(\omega)$, when analytically continued into the complex energy plane.
We can then compute the pole, 
$\mathcal{E}_k = E_k - i \frac{\Gamma_k}{2}$ of the system
that represents the single metastable state of the internal system. 
The real part, $E_k$, correspnds to the physical resonance energy which dictates the value of the incident wave energy $\omega$ at which scattering is maximal. 
In contrast,
the imaginary part, 
$\Gamma_k$, is the resonance width, which dictates the spectral breadth of the resonance (also, the lifetime 
$\tau_k \propto 1/\Gamma_k$, or resonator coupling $\kappa$) of the intermediate compound state. This allows us to connect the observables of the scattering process
to the system, with a model-independent way of thinking about the resonance frequency $\omega_0\sim E_k$.

Writing out $\mathbf{S}(\omega)$ explicitly for the $(1, 1)$ System, we get:
$$\mathbf{S}^{(1, 1)}(\omega) = 1 - \frac{2 i \pi {W}^{2}}{\omega - {H_{\mathrm{eff}}}}$$
where our singleton matrices $W$ and $H_{\mathrm{eff}}$ are the coupling amplitude and the energy of
the single isolated mode.

If we now take the ratio of derivatives as defined in the orthogonality metric section, we get that:

$$
\frac{d\mathbf{S^{(1, 1)}}(\omega)/d\omega}{d^2\mathbf{S^{(1, 1)}}(\omega)/d\omega^2}
= 
- \frac{\omega}{2} + \frac{H_{\mathrm{eff}}}{2}
$$

The eigenvalue-resonance correspondence points us to the $i$-th eigenvalue of the system being $\nu_i=\omega_i - \frac{i \Gamma_{i}}{2}$. This allows us to rewrite this as:

$$
\frac{d\mathbf{S^{(1, 1)}}(\omega)/d\omega}{d^2\mathbf{S^{(1, 1)}S}(\omega)/d\omega^2} = - \frac{\delta_{0}}{2} - \frac{i \Gamma_{0}}{4}
$$

Notice how this is the same result as in the [Microwave Resonator Construction](#a-microwave-resonator-) section, with a change in variables
$\Gamma_0 \xrightarrow{} 2\kappa_0$. The real part goes through 
$0$ only at resonance and the imaginary offset at resonance corresponds to the effective coupling/loss of the resonator.

We can also solve this explicitly by writing out $H_0$ and the interaction term via the coupling,
and we would end up with the same result.

$$\mathbf{S^{(1, 1)}}(\omega) =1 - 2 i \pi w_{1} \left(\omega - h_{0} + i \pi w_{1}^{2}\right)^{-1} w_{1}$$

Rewriting $\pi w_{00}^{2} \to \kappa$ and solving for the orthogonality:

$$
\frac{d\mathbf{S^{(1, 1)}}(\omega)/d\omega}{d^2\mathbf{S^{(1, 1)}S}(\omega)/d\omega^2}
= 
-\frac{1}{2}\left(\omega - h_{0} + i \kappa\right)
$$

Which matches the definition of the eigenvalue-based derivation.

## The $(2, 1)$-System: Extending to Multiple Scatterers

The previous section shows that extending the method to an aritrary model of resonance works, and hints that as long as one can rewrite a system-of-interest as a $(1, 1)$-System: 
for example, in a system with two resonances, doing a pole reduction on the mode that is well-detuned ($|\omega - \mathcal{E}_1| \ll |\omega - \mathcal{E}_2|$ wlog.), the orthogonality is a good metric
for extracting $\omega_1$ and $\kappa_1$. This reduced effective Hamiltonian can now be used normally as a $(1, 1)$-System, however, it lacks the regime of hybridization, a requirement for the universality of the method on all scattering systems.

For this section, we will do two analytical transformations that help us think about two distinct regimes:
- Far-detuned ($\omega_2 - \omega_1 \ll \kappa$), and
- Hybridized Resonanaces ($\omega_2 - \omega_1 \gg \kappa$)

In practice, the safety factor here is around $4$ (as in $\omega_2 - \omega_1 \lt \frac{1}{4}\kappa$ and $\omega_2 - \omega_1 \gt 4\kappa$,
respectively). This bound of 4 is nicely illustrated in figure 7 of 
[Circle fit optimization for resonator quality factor measurements: Point redistribution for maximal accuracy](https://journals.aps.org/prresearch/pdf/10.1103/PhysRevResearch.6.013329)
where: 
- The entropy of a single photon detuned by $4\kappa$ is $20\times$ smaller than the maximum entropy, and
- the entropy function looks locally quadratic when $\Delta \lt \frac{1}{4} \kappa$, such that the sum of two quadratics is a new quadratic.

We will take $\kappa = \kappa_1 = \kappa_2$ wlog. as the coupling has two effects:
1. visibility of the resonance (how many photons reach the probe), and
2. interference effects where photons reflect back into the internal system. 

This can be done wlog since effect (1) can be ignored, it will only matter in the regime of $\frac{1}{4}\kappa<\omega_2 - \omega_1 < 4\kappa$.
Whereas for effect (2), we can set $\kappa = \sqrt{\kappa_1 \kappa_2}$, and since the coupling into and out of 
the internal system is symmetric in the (2, 1) case, this ends up covering the same parameter
dependence as if we had to do it separately. The existence of a choice for rewriting the couplings
and rescaling at the end, shows that the derivation will still hold. Note that the rescaling of an
order-1 polynomial around $0$ is an order-1 polynomial that crosses $0$ at the same spot, and the
offset is rescaled - meaning that the extracted $\Gamma$ is also scaled appropriately.

We will be explicitly solving the system in $\ref{eq:general_resonance}$, with 
$N, M = (2, 1)$ with the corresponding eigenvalues:
$$
\nu^\pm = 
\frac{1}{2}\left( h^{\mathrm{eff}}_{0,0} + h^{\mathrm{eff}}_{1,1} \right) \pm 
\frac{1}{2}\sqrt{\left(h^{\mathrm{eff}}_{0,0} + h^{\mathrm{eff}}_{1,1}\right)^{2} - 4 h^{\mathrm{eff}}_{0,0} h^{\mathrm{eff}}_{1,1} + 4 h^{\mathrm{eff}}_{0,1} + h^{\mathrm{eff}}_{1,0}}
$$

TODO: update above expr. with $H_{eff}$ non-diagonal


### $(2, 1)$-System, Regime I: Far Detuned

To better handle the case of far detuning, we will define a scalar $o = \omega_2 / \omega_1$, such that in the limit
that $o \to \infty$, the internal processes are infinitely detubed. We will choose process $\omega_1$ to be the
process of interest wlog. We will also define the scalar $\tilde{o} = h_2/h_1$ which is invariant to the external system.

After expanding $\frac{d\mathbf{S^{(2, 1)}}(\omega)/d\omega}{d^2\mathbf{S^{(2, 1)}}(\omega)/d\omega^2}$,
we will map the symbol $\tilde{o} W^2 \to \tilde L$, that respresents the loss part of the detuning. This
allows us to deal with the two different limits imposed by detuning on the resonance and loss of the system
(i.e. the pole location and value).

Taking the limit of $\tilde{o}\to \infty$ while leaving $\tilde{L}$ gives us the final expression
$$
\lim_{\tilde{o}\to \infty} \frac{d\mathbf{S^{(2, 1)}}(\omega)/d\omega}{d^2\mathbf{S^{(2, 1)}}(\omega)/d\omega^2} = \frac{1}{2}h_0 - \frac{1}{2}\omega = - \frac{\delta_{0}}{2} - \frac{i \Gamma_{0}}{4}
$$

independent of the cross-coupling terms or the second resonance. This result is identical to the above
statement of diagonalizing the Hamiltonian and performing a separation of orders to analyze the $(2, 1)$
system as a set of 2 $(1, 1)$-Systems.

This further allows us to investigate other regimes of $\tilde o$ and the impact of interference from the
secondary mode.

TODO...


### $(2, 1)$-System, Regime II: Hybridized Resonanaces

We can now take the limit of $\tilde o \to 1$, marking the resonances overlapping.
In the presence of a channel for them to communicate through, these resonances will
hybridize:

<!-- $$
\lim_{\Delta \to 0} \frac{d\mathbf{S^{(2, 1)}}(\omega)/d\omega}{d^2\mathbf{S^{(2, 1)}}(\omega)/d\omega^2} = 
\frac{\left(- \chi - \delta_0^{sep}\right) \left(- \chi e^{i \phi} - \delta_0^{sep}\right) \left(- \chi^{2} e^{i \phi} + \left(\delta_0^{sep}\right)^{2} + i \pi \kappa \left(\chi \left(e^{i \phi} + 1\right) + 2 \delta_0^{sep}\right)\right)}{- \chi^{3} \left(e^{i \phi} + 1\right) e^{i \phi} + \chi^{2} \left(- 6 \delta_0^{sep} e^{i \phi} + i \pi \kappa \left(e^{i \phi} - 1\right)^{2}\right) - 3 \chi \left(\delta_0^{sep}\right)^{2} \left(e^{i \phi} + 1\right) - 2 \left(\delta_0^{sep}\right)^{3}}
$$ -->


$$
\lim_{\Delta \to 0} \frac{d\mathbf{S^{(2, 1)}}(\omega)/d\omega}{d^2\mathbf{S^{(2, 1)}}(\omega)/d\omega^2} = 
\frac{
    \left(\left(\omega - h_{0}\right)^{2} + 2\left(\omega - h_{0}\right) \operatorname{re}{\left(\chi\right)} + \left|{\chi}\right|^{2}\right) \left(\left(\omega - h_{0}\right)^{2} + 2 i \kappa \left(\omega - h_{0} + \operatorname{re}{\left(\chi\right)}\right) - \left|{\chi}\right|^{2}\right)
    }{
    4 i \kappa - 12 (\omega - h_{0}) + 6 \left(\omega - h_{0}\right)^{2} \operatorname{re}{\left(\chi\right)} + 2 \left(\omega - h_{0}\right)^{3} + 2 \operatorname{re}{\left(\chi\right)} \left|{\chi}\right|^{2}
}$$

In the limit where $\chi$ is real ($\cos(\arg \chi) \to 0$),  we get the simpler solution:

$$
\lim_{\tilde o, \cos(\arg \chi) \to 0} \frac{d\mathbf{S^{(2, 1)}}(\omega)/d\omega}{d^2\mathbf{S^{(2, 1)}}(\omega)/d\omega^2}
= - \frac{1}{2}(\omega - h_0 + \chi) - 2i\kappa

$$

TODO: add note on real chi meaning

The notable difference between the two regimes is the introduction of an interference
term $\chi$ that shifts the resonant modes.

### $(2, 1)$-System, Intermediate Regime

Let $\tilde q = \frac{\tilde o - 1}{\delta_0}$:

$$
\frac{d\mathbf{S^{(2, 1)}}(\omega)/d\omega}{d^2\mathbf{S^{(2, 1)}}(\omega)/d\omega^2} = 
\dfrac{
    - \left(\delta_0 + (1-\tilde q)^2\right) (\delta_0 +2i\kappa) (1-h_0\tilde q)
}{
2 \left(\delta_0 + \delta_0 (1-h_0 \tilde q)^3 +i\kappa h_0^2 \tilde q^2 \right)
}
$$



<!-- ### $(2, 1)$-System, Regime II: Hybridized Resonanaces

Looking at the other extreme regime, we will take the change of variables $h_\pm = \frac{1}{2} (h_0 \pm h_1)$
(and similarly define $\omega_\pm$).
Note that we can write the detuning of the internal resonances as $\Delta=2\omega_-$, where we can
represent hybridization as occuring in the limit of $\Delta << \kappa$, we will take the limit of $\Delta \to 0$.

In this limit, we get the final system:

$$
\lim_{\Delta \to 0} \frac{d\mathbf{S^{(2, 1)}}(\omega)/d\omega}{d^2\mathbf{S^{(2, 1)}}(\omega)/d\omega^2} = 

$$



### Trash

Starting with equation $\ref{eq:general_resonance}$, 
we can now define $S^{(2, 1)}$ 
using the $2\times 2$ matrix
$\mathbf{H}_{\mathrm{0}}$ and the $2\times 1$ coupling matrix
$\mathbf{W}$.

The eigenvalues of $S^{(2, 1)}$'s corresponding $\mathbf{H}_{\mathrm{eff}}$ are:
$$
\nu^\pm = 
\frac{1}{2}\left( h^{\mathrm{eff}}_{0,0} + h^{\mathrm{eff}}_{1,1} \right) \pm 
\frac{1}{2}\sqrt{\left(h^{\mathrm{eff}}_{0,0} + h^{\mathrm{eff}}_{1,1}\right)^{2} - 4 h^{\mathrm{eff}}_{0,0} h^{\mathrm{eff}}_{1,1} + 4 h^{\mathrm{eff}}_{0,1} + h^{\mathrm{eff}}_{1,0}}
$$

We can rewrite the two resonance system as

$$
\nu_+= \nu^+ +\nu^-= h^{\mathrm{eff}}_{0,0} + h^{\mathrm{eff}}_{1,1}\\
\nu_-= \sqrt{\nu_+^{2} + 4\Delta^2}
$$

$\Delta = \sqrt{{H_{eff}}_{0,1} {H_{eff}}_{1,0} - {H_{eff}}_{0,0} {H_{eff}}_{1,1}}$

$\nu_+$ 


??? As long as you don't have a resonant interference path with readout? Need to test more

Variable change important, loss term skips limit argument, it will cancel out anyhow

Add the assumption (wlog) that kappa1=kappa2 to make the equations more tractable. This is okay as it changes 1) visibility of resonance (how many photons reach the probe, that's all good) and 2) interference where photons reflect back into the internal system. We can choose kappa such that kappa = sqrt(kappa1 * kappa2), and since the coupling into and out of is symmetric in the (2, 1) case, this ends up covering the same parameter dependence as if we had to do it separately. -->




## The $(1, 2)$-System: Extending to Multiple Observables

Now we will look at the case of having 1 internal process,
but that process is coupled to two ports. We will now have
only one term in the internal system $h_{\mathrm{0}}$:

$$
\mathbf{S^{(1, 2)}}(\omega) = 
\left[\begin{array}{cc}1 & 0\\0 & 1\end{array}\right] - 2 i \pi \left[\begin{matrix}w_1\\w_2\end{matrix}\right] \left(\omega \left[\begin{array}{c}1\end{array}\right] + \left[\begin{matrix}- h_{0} + i \pi \left(w_1^{2} + w_2^{2}\right)\end{matrix}\right]\right)^{-1} \left[\begin{matrix}w_1 & w_2\end{matrix}\right]
$$

Notice that we can expand this into:
$$
\mathbf{M} = \frac{1}{Z}\left[\begin{matrix}\Omega +Y & - X\\- X & \Omega - Y\end{matrix}\right]
$$

$$
\begin{align*}
\Omega &= \omega - h_0 \\
\Gamma &= i \pi (w_0^2 + w_1^2) \\
X &= 2 i \pi w_0 w_1 \\
Y &= i \pi (w_1^2 - w_0^2) \\
Z &= \Omega + \Gamma
\end{align*}
$$

$X$ represents the interaction strength between the two ports. $Y$ and $\Gamma$ represent
the imbalance and total loss, such that $\Gamma = i(\kappa_{\mathrm{int}} + \kappa_0 + \kappa_1)$
and $\kappa_i = \pi \omega_i^2$.

Computing the orthogonality metric on all 4 entries:


$$
\frac{d\mathbf{S^{(1, 2)}}(\omega)/d\omega}{d^2\mathbf{S^{(1, 2)}}(\omega)/d\omega^2}
=
-\frac{1}{2} \left(
    \omega - h_0 + i \kappa_{\mathrm{tot}}
\right)
    \left[\begin{matrix} 1 & 1 \\ 1 & 1\end{matrix}\right]
$$

Notice how this works in an identical fashion as the $(1, 1)$-case across
both coupled ports, even in the case of transmission measurements involving
two ports.

## The $(N, M)$-System: Universality

Using these two derivations, we can extend this to an $(N, M)$ system by:
- recursively decoupling $N$ degrees of internal freedom in a similar fashion to the
[$(2, 1)$-System](#the--system-extending-to-multiple-scatterers) above. 
- we can choose to readout or hide a subset of the $M$ ports as we choose for computing
the orthogonality. For the cross-coupling terms, this is contained within the interaction
term and is treated as hybridization.

The failure modes for this are:
- When the interaction between two modes is neither hybridized nor detuned enough. This will
leave a stray interaction term, we calculate the imposed error in the [$(2, 1)$-System](#the--system-extending-to-multiple-scatterers) section.
- Probing fully decoupled internal modes (there is no way for photons to couple to our instrument)


TODO: flush this next paragraph out

If a system has one particularly odd resonance (say the denominator is some convoluted function),
you can rewrite the denominator as a system of $N$-internal hybridized process (this should work 
since you want to taylor expand it near 0 to conserve divergence), then project it down onto the 
effective $(1, 1)$-System.