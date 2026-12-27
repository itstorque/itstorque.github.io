---
title: Symbolic Distillation of Resonance-Featured Expressions
date: "2025/01/11"
emoji: 🔭
post_published: false
summary: 
    Symbolic Model Discovery of Resonance-Like Features.
---

Symbolic model discovery is an active area of research and a promising
candidate for interpretable Machine Learning in the sciences. The main
premise is, traditional ML methods, such as deep learning, are able
to learn and discover really well - however, lacking the interpretability
a derived expression would. 

Symbolic Regression (SR) is a type of regression analysis that searches over
the space of expression trees to best represent a form of data. The
Julia `SymbolicRegressions.jl` Package is my choice of SR backend 
due to its extensibility, speed and overall feature set (thanks Miles Cranmer!).
`SymbolicRegressions.jl` uses a genetic algorithm to evolve populations
of expressions allowing for crossover between those populations.

While this is a great method that works well for clean, simple, 
low-dimensional data, it fails to succinctly and quickly find 
a lot of expression forms that I tend to care about when working
on my kinds of math and physics. One particular fact of note I came
across after starting this project is the performance of symbolic
regression from the paper [Symbolic Regression with a Learned Concept Library](https://arxiv.org/pdf/2409.09359). Table 7 in the supplementary
underscores how for some expression forms, symbolic regression fails
to capture the equations. Table 6 also showcases examples of fits on 
the Feynman Equations dataset (a compilation from Feynman's lectures)
and 