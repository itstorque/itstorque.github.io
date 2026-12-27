I came across the Nature paper "[Periodic cooking of eggs](https://www.nature.com/articles/s44172-024-00334-w#Sec9)" and, as an enthusiast of simulation-based culinary arts and jammy yolks, found it intriguing. 

Given my full-time job, living in a house with friends who hold regular dinner gatherings, and many projects to manage (like this one!), I understand that the time investment in cooking an egg should be included in the definition of egg optimality. 

To discover my optimal eggs, I developed a [Julia FEM simulation](https://github.com/itstorque/pulsed-egg-cooking) to simulate thermal transport and gelation dynamics of an egg. 

We can now frame this as an optimal control problem to identify the best cooking methods for a desired egg profile.

<figure markdown="1">
   <img src="egg_images/annotated_egg2.jpg" class='large'>
   <figcaption>Picture of eggs cooked using 2 pulsed methods; each column of eggs is labeled by a number. Egg (1) shows the proposed faster pulsed cooking method, (2) is a recalibrated version of the original cooking sequence from the Nature paper, and (3) is a different cross-section of an egg cooked using the Nature paper method. Eggs (1) and (2) are qualitatively similar despite the $\times 2.7$ faster cook time.</figcaption>
</figure>

After discussing the topic with my friend Rihn, they expressed disappointment in the paper's definition of optimality, as they personally prefer fully cooked yolks and slimy raw whites. 

While this may seem challenging due to the different dominant egg modes and the varying gelation activation energies of the yolk and albumen, we can create a simulation where this is achievable.

Throughout this blog, we will cover:
1. A derivation of the models required to simulate the dynamics of boiling an egg, as implemented in our repo [BoilingEggSimulations.jl](https://github.com/itstorque/pulsed-egg-cooking)
2. Simulations of egg temperatures and gelation from the [BoilingEggSimulations.jl](https://github.com/itstorque/pulsed-egg-cooking) repo
3. Experimental validation of those temperature profiles:
   <ol type="a">
   <li>Reproducing the pulsed egg from the Nature paper</li>
   <li>A comparison with the newly proposed faster pulsed cooking method</li>
   <li>A "cursed egg" showcasing raw whites and fully gelled yolks</li>
   </ol>
4. A robotic arm that can be programmed with the desired temperature pulses to optimally cook an egg
5. A calibration method you can use after cooking a pulsed egg

<!-- Their joking aside, I got sucked into the question of how hard
would it be for one to cook the egg yolks completely while having
the egg whites still not undergo gelation. As an obvious first step,
I had to reproduce the simulations of Di Lorenzo et al. in Julia
and then search the parameter space for these cursed regimes where
we can get Rihn's optimal egg. -->
## The model

Instead of using a Computational Fluid Dynamics (CFD) tool, 
as done in the Di Lorenzo paper, 
I will write my own Julia simulation using [`OrdinaryDiffEq.jl`](https://docs.sciml.ai/OrdinaryDiffEq/stable/).

In the simulations, we will examine the thermal transport problem as well as the gelation (turning from a goopy liquid egg into a cooked egg) problem. 
We will model the egg as having a Dirichlet boundary condition along the shell, since water has a high heat capacity and is assumed to be at that temperature before the eggs are placed in.

The assumptions in the Di Lorenzo paper are as follows:
1. 

I will introduce an additional assumption that the problem 
is reducible to 1D. 
If the egg were a perfect sphere, this would be a guaranteed assumption. 
The symmetry along the sphere and the boundary condition ensures that there should be minimal components along the theta and phi directions inside the sphere. 
However, since our egg is oval-shaped (reflective but not rotationally symmetric), this is not guaranteed, as various oval egg modes might appear.

![alt text](egg_cell_loc_effect.png){:.small_figure}

Given that we are ignoring the presence of an air cell within the egg, which greatly affects the thermal modes, and that actual eggs experience convection, assuming the problem is 1D will be reasonable. 
Since we assume that gelation is also independent of nearby portions that have already gelled, we can conceptualize that in the steady state of the egg, a single 1D slice will average over the modes to simulate the slice.

The 1D slice we take extends from one edge of the egg through the yolk to the other edge, 
with both edges (referred to as left and right) held at a constant temperature using a Dirichlet boundary condition. 
This temperature refers to the temperature pulsed between boiling and cooling in the periodic cooking of eggs paper. 
Our pulsing follows hard transitions in temperature due to the fact that the eggs are removed and submerged into baths at different temperatures. 
We assume that the accessible heat energy in the water bath overwhelms that of the egg, and thus it remains constant.

The Julia code accommodates different geometric and thermal parameters of the yolk and albumen. 
The heat equation being solved is:

$$\frac{\partial T}{\partial t} = \alpha \nabla^2 T + S(z)$$

where the first term corresponds to the typical thermal conduction model and $S(z)$ allows us to 
test various internal components for thermal generation. 
This can help us examine higher-dimensional harmonics in the egg and their effects (e.g., heat being injected from a slice above the one we took).

The thermal diffusivity coefficient, $\alpha$, depends on temperature and material. 
As such, we will need two variants, $\alpha_{\mathrm{albumen}}$ and $\alpha_{\mathrm{yolk}}$, corresponding to the two constituent egg "materials". 
We will also incorporate temperature dependence into them ($\alpha_{\mathrm{albumen}}(T)$ and $\alpha_{\mathrm{yolk}}(T)$) based on the data presented in [2]. 
This temperature dependence is expressed in terms of other well-characterized measurables:

$$\alpha_{i}(T_i) = \dfrac{k_i(T_i)}{c_i\rho_i(T_i)}$$

where $i$ refers to a cross-section $i$ of the egg, indicating the position and material (yolk or albumen). 
For example, as the egg white heats up, its density changes, resulting in a change in thermal diffusivity.

Defining the Laplacian operator in one dimension: 

$$\nabla^2 T = \frac{\partial^2 T}{\partial z^2}$$

We can then discretize it to obtain: 

$$\nabla^2 T_i = \frac{T_{i-1} - 2T_i + T_{i+1}}{\Delta z^2}$$

Finally, we translate this to an update function for the thermal state: 

$$T(t + \Delta t) = T(t) + \Delta t \left( \alpha \nabla^2 T + S(z) \right)$$

In the code, this is implemented using a `SplitODEProblem` that takes in a time-evolving matrix $D(t)\sim D(\vec T)$ 
where $D(\vec T) = \vec\alpha(\vec T) \odot \nabla^2$ and a right-hand side that sets the boundary conditions and other thermal inputs 
$S(z)$. 
The boundary conditions are set as $\alpha_{\mathrm{albumen}}(T_{\mathrm{drive}})\cdot T_{\mathrm{drive}} / \Delta z^2$, and unless otherwise stated, $S(z)=0$.

TODO: insert 1D chain thermal properties

TODO: insert parameters used for egg

TODO: insert reactivity equations

We will model doneness (the process of having a node $i$ go through gelation, $X_i(t) \in [0, 1]$) in a manner similar to the paper 
using the Arrhenius equation as they did:

$$ \frac{dX_i(t)}{dt} = A_i\cdot \exp\left(\frac{E_{a, i}}{R\cdot T_i(t)}\right) $$

where $E_{a, i}$ is the activation energy for gelation for the node at 
$i$ (with two different values based on albumen or yolk) and similarly $A_i$ is the 
pre-exponential factor. 
$T_i(t)$ is the temperature of node $i$ at time $t$ from the thermal transport simulations, and $R$ is the universal gas constant. 
As the eggs cook, we expect this to transition from $0$ to $1$, corresponding 
to how "done" the eggs are.

TODO: add note on how the two phases meet at 15mm
## Results

## Simulating "DC" Egg Cooking

Comparing the DC solution of the solver and the paper, we observe good agreement. Below is a Julia simulated plot.

<figure markdown="1">
   <img src="hard_boiled_egg.png">
   <figcaption>Simulation of hard-boiling an egg at 100°C. The left plot shows the temperature of different cross-sections of the egg. The right plot illustrates the gelation/degree of cooking of the egg.</figcaption>
</figure>

<figure markdown="1">
   <img src="soft_boiled_egg.png">
   <figcaption>Simulation of soft-boiling an egg at 100°C. This is identical to hard-boiling, except for a shorter total cooking time.</figcaption>
</figure>

<figure markdown="1">
   <img src="sous_vide_egg.png">
   <figcaption>Simulation of a sous-vide egg at 65°C.</figcaption>
</figure>

## Pulsing the Egg

Reproducing the results from the Di Lorenzo paper:

<figure markdown="1">
   <img src="pulsing_egg.png">
   <figcaption></figcaption>
</figure>

However, this approach requires significant effort, swapping between two dishes for 32 minutes. To speed things up, I conducted a simulation where the bath temperature fluctuates between multiple fixed values. This method helps gauge the discrepancy between yolk and white temperatures. By cooling down from 100°C to 50°C (instead of 20°C), we can align the two egg phases' temperatures before raising it back to 100°C. 

To further cook the yolk, we can use the fluctuating temperatures to modulate the cooking rate. The result below showcases a cook time of 10 minutes (with a 2-minute cooldown during which cooking continues), where the temperature takes the following values: $T_i \in [100\rm{°C}, 50\rm{°C}, 100\rm{°C}, 30\rm{°C}, 100\rm{°C}]$, swapping between $i$ and $i+1$ every 2 minutes.

<figure markdown="1">
   <img src="faster_pulsing_egg.png">
   <figcaption></figcaption>
</figure>

This approach yields the same doneness in a time that is three times faster.

<figure markdown="1">
   <img src="egg_images/fast_optimal_eggs.png">
   <figcaption></figcaption>
</figure>

<br/>

## The Cursed Egg

Despite all these simulations, we still haven't verified Rihn's quest for a cursed egg. I found multiple pulsing regimes that yield the desired outcome. However, I opted for a slow sinusoidal temperature variation, as it is easy to implement—analogous to adjusting the stovetop dial over time. Here is the solution I found.

<figure markdown="1">
   <img src="cursed_sin_egg.png">
   <figcaption></figcaption>
</figure>

Notice how this egg has a fully cooked yolk while the whites remain quite raw.
## Experimental Methods

<figure markdown="1">
   <img src="egg_images/harness.jpeg">
   <figcaption></figcaption>
</figure>

## Acknowledgements

- **Rihn**
- **Sophia Diggs-Galligan**
- **Anders Olsen**
## References

1. Main paper
2. Parameters paper