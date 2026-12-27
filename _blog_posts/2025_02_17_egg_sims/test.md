I came across the Nature paper "[Periodic cooking of eggs](https://www.nature.com/articles/s44172-024-00334-w#Sec9)" and, as an enthusiast of 
simulation-based culinary arts and jammy yolks, found it intriguing. Given my full-time job, living in a house with friends who host regular dinners, and juggling multiple projects (like this one!), I appreciate how the time involved in cooking an egg should factor into the definition of optimality. To discover my optimal eggs, I developed a 
[Julia FEM simulation](https://github.com/itstorque/pulsed-egg-cooking) to model thermal transport and gelation dynamics in eggs. 
We can now approach this as an optimal control problem to identify the best cooking methods for a desired egg profile.

<figure markdown="1">
   <img src="egg_images/annotated_egg2.jpg" class='large'>
   <figcaption>Picture of eggs cooked using two pulsed methods; each column is labeled by a number. 
   Egg (1) depicts a proposed faster pulsed cooking method, (2) is a re-calibrated version of the original cooking sequence from the Nature paper, and (3) shows a different cross-section
   of an egg cooked using the Nature method. Eggs (1) and (2) are qualitatively similar despite the $\times 2.7$ faster cook time.</figcaption>
</figure>

After discussing the topic with my friend Rihn, they expressed disappointment in the definition of optimality in this paper, as they personally prefer
a fully cooked yolk with slimy raw whites. While this seems challenging due to the emergence of different dominant egg modes and the differing gelation activation energies of the yolk and albumen, we find a simulation where this is achievable.

Throughout this blog, we will cover:
1. A derivation of the models required to simulate the dynamics of boiling an egg, as implemented in our repo [BoilingEggSimulations.jl](https://github.com/itstorque/pulsed-egg-cooking)
2. Simulations of egg temperatures and gelation from the [BoilingEggSimulations.jl](https://github.com/itstorque/pulsed-egg-cooking) repo
3. Experimental validation of those temperature profiles:
   <ol type="a">
   <li>Reproducing the pulsed egg from the Nature paper.</li>
   <li>A comparison with the new proposed faster pulsed cooking method.</li>
   <li>A "cursed egg" showcasing raw whites and fully gelled yolks.</li>
   </ol>
4. A robotic arm that can be programmed with the desired temperature pulses to cook an egg optimally.
5. A calibration method you can use after cooking a pulsed egg.

<!-- Their joking aside, I got sucked into the question of how hard
would it be for one to cook the egg yolks completely while having
the egg whites still not undergo gelation. As an obvious first step,
I had to reproduce the simulations of Di Lorenzo et al. in Julia
and then search the parameter space for these cursed regimes where
we can get Rihn's optimal egg. -->

# The model

Instead of using a Computational Fluid Dynamics (CFD) tool 
as done in the Di Lorenzo paper,
I will write my own Julia simulation using [`OrdinaryDiffEq.jl`](https://docs.sciml.ai/OrdinaryDiffEq/stable/).

In our simulations, we will focus on the thermal transport problem and the gelation process (turning goopy liquid egg into a cooked egg). We will model the egg with a Dirichlet boundary condition along the shell, since water has a high heat capacity and is assumed to be at that temperature before the eggs are placed in.

The assumptions made in the Di Lorenzo paper are as follows:
1. 

I will introduce one additional assumption: that the problem is reducible to 1D. This holds if the egg were a perfect sphere - the symmetry ensures minimal components along the theta and phi directions. However, since our egg is oval-shaped (reflective but lacking rotational symmetry), this is not guaranteed, as various oval egg modes may arise.

![alt text](egg_cell_loc_effect.png){:.small_figure}

Given that we are already ignoring the presence of an air cell within the egg, which significantly affects the thermal modes, and considering that convection occurs in an actual egg, assuming a 1D problem is reasonable. As we assume that gelation is independent of nearby regions that have undergone gelation, we can imagine that during steady-state operation, a single 1D slice of an egg will average over the modes to yield the simulated slice.

The 1D slice we examine extends from one edge of the egg through the yolk to the other edge, 
where both edges (referred to as left and right) are held at a constant temperature using a Dirichlet boundary condition. This temperature refers to the pulsing between boiling and cooling in the periodic cooking of eggs paper. Our pulsing exhibits hard temperature transitions because the eggs are removed and submerged into baths maintained at different temperatures. We assume the accessible heat energy in the water bath overwhelms that of the egg, resulting in a constant temperature.

The Julia code incorporates various geometric and thermal parameters of the yolk and albumen. The heat equation being solved is:

$$\frac{\partial T}{\partial t} = \alpha \nabla^2 T + S(z)$$

The first term corresponds to the typical thermal conduction model, and $S(z)$ enables us to test various internal components for thermal generation. This approach helps us evaluate other higher-dimensional harmonics in the egg and their effects (for instance, heat being injected from a slice above our selected one). 

The thermal diffusivity coefficient, $\alpha$, is temperature and material-dependent, necessitating two variants: $\alpha_{\mathrm{albumen}}$ and $\alpha_{\mathrm{yolk}}$, corresponding to the two constituent "materials" of the egg. We will also incorporate temperature dependence ($\alpha_{\mathrm{albumen}}(T)$ and $\alpha_{\mathrm{yolk}}(T)$) based on well-characterized data.

$$\alpha_{i}(T_i) = \dfrac{k_i(T_i)}{c_i\rho_i(T_i)}$$

Here, $i$ refers to a cross-section of the egg, indicating its position and material (yolk or albumen). For instance, as the egg whites heat up, their density changes, leading to variations in thermal diffusivity.

We define the Laplacian operator in one dimension as: 

$$\nabla^2 T = \frac{\partial^2 T}{\partial z^2}$$

We can then discretize it to obtain: 

$$\nabla^2 T_i = \frac{T_{i-1} - 2T_i + T_{i+1}}{\Delta z^2}$$

Finally, we translate this into an update function for the thermal state: 

$$T(t + \Delta t) = T(t) + \Delta t \left( \alpha \nabla^2 T + S(z) \right)$$

In the code, this is implemented using a `SplitODEProblem` that takes a time-evolving matrix $D(t)\sim D(\vec T)$, where $D(\vec T) = \vec\alpha(\vec T) \odot \nabla^2$, and a right-hand side that sets the boundary conditions and other thermal inputs, $S(z)$. The boundary conditions are set as $\alpha_{\mathrm{albumen}}(T_{\mathrm{drive}})\cdot T_{\mathrm{drive}} / \Delta z^2$, and unless otherwise stated, $S(z)=0$.

TODO: insert 1D chain thermal properties

TODO: insert parameters used for egg

TODO: insert reactivity equations

We will model doneness (the process of a node $i$ undergoing gelation, $X_i(t) \in [0, 1]$) similarly to the paper using the Arrhenius equation:

$$ \frac{dX_i(t)}{dt} = A_i\cdot \exp\left(\frac{E_{a, i}}{R\cdot T_i(t)}\right) $$

Here, $E_{a, i}$ denotes the activation energy for gelation at node 
$i$ (with two different values based on albumen or yolk), and $A_i$ is the corresponding pre-exponential factor. 
$T_i(t)$ is the temperature of node $i$ at time $t$ from the thermal transport simulations, and $R$ is the universal gas constant. As the eggs cook, we expect this to transition from $0$ to $1$, indicating how "done" the eggs are.

TODO: add note on how the two phases meet at 15mm

# Results