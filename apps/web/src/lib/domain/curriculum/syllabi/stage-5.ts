/**
 * Authored Open Syllabus entries for planned Stage 5 (Undergraduate) Mathematics courses.
 */

import type { MathCourseSyllabus } from '#lib/domain/curriculum/syllabi/types.ts';

export const STAGE_5_SYLLABI: Readonly<Record<string, MathCourseSyllabus>> = {
  'multivariable-calculus': {
    courseSlug: 'multivariable-calculus',
    updatedAt: '2026-12-21',
    seoTitle: 'Multivariable & Vector Calculus Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Multivariable Calculus syllabus covering gradients, Lagrange multipliers, multiple integrals, curl, divergence, and Stokes Theorem.',
    excerpt:
      'Calculus in two and three dimensions turns single-variable slopes and areas into gradients, tangent planes, flux across surfaces, and circulation around loops. This syllabus follows the standard Calculus 3 sequence from vectors in $\\mathbb{R}^n$ and partial derivatives through multiple integrals and the classical vector calculus theorems.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Vectors, lines, planes, and quadric surfaces in R^n',
        description:
          'Work with vectors in two, three, and higher dimensions using dot products, cross products, projections, and coordinate equations for lines, planes, and quadric surfaces.',
      },
      {
        unitNumber: 2,
        title: 'Vector-valued functions and space curves',
        description:
          'Differentiate and integrate parametric curves in $\\mathbb{R}^3$ to compute velocity, arc length, curvature, torsion, and the moving Frenet-Serret frame.',
      },
      {
        unitNumber: 3,
        title: 'Partial derivatives, gradients, and multivariable optimization',
        description:
          'Use partial derivatives, the multivariable chain rule, directional derivatives, and tangent planes to classify local extrema with the Hessian test and solve constrained problems via Lagrange multipliers.',
      },
      {
        unitNumber: 4,
        title: 'Multiple integrals and coordinate Jacobians',
        description:
          'Evaluate double and triple integrals in Cartesian, polar, cylindrical, and spherical coordinates while tracking how the Jacobian determinant scales area and volume elements.',
      },
      {
        unitNumber: 5,
        title: 'Vector fields, flux, and the classical integral theorems',
        description:
          'Analyze conservative fields, potential functions, curl, and divergence to connect line integrals and surface flux integrals through Green, Stokes, and Divergence Theorems.',
      },
    ],
    milestones: [
      'Computes gradients, tangent planes, and directional derivatives and interprets them geometrically on contour maps and surfaces.',
      'Classifies unconstrained critical points with the Hessian test and solves constrained optimization problems using Lagrange multipliers.',
      'Sets up and evaluates double and triple integrals across Cartesian, cylindrical, and spherical coordinates with exact Jacobian factors.',
      'Identifies conservative vector fields and evaluates line and surface flux integrals using Green, Stokes, and Divergence Theorems.',
    ],
    misconceptions: [
      {
        title: 'Treating the gradient vector as tangent to a level curve',
        explanation:
          'Learners often sketch the gradient along a contour line because single-variable derivatives align with tangent lines. Moving along a level curve keeps the function value constant, so the direction of steepest ascent is always perpendicular to the contour.',
      },
      {
        title: 'Omitting the Jacobian volume factor in cylindrical or spherical integrals',
        explanation:
          'Writing $d\\rho\\,d\\phi\\,d\\theta$ directly treats curved coordinate wedges as uniform unit cubes. Because spherical wedges widen with radius and polar angle, multiplying by $\\rho^2 \\sin(\\phi)$ accounts for the true physical volume element.',
      },
      {
        title: 'Confusing divergence with curl in a vector field',
        explanation:
          'Both operators combine partial derivatives of field components, making them easy to mix up algebraically. Divergence measures net outward expansion from a point, whereas curl measures local spinning circulation around an axis.',
      },
      {
        title: 'Reversing boundary orientation when applying Stokes Theorem',
        explanation:
          'Picking an arbitrary curve direction without matching it to the chosen surface normal flips the sign of the integral. Checking the right-hand rule around the surface boundary keeps circulation and flux signs consistent.',
      },
    ],
    faqs: [
      {
        question: 'How does this Multivariable Calculus syllabus map to college Calculus 3?',
        answer:
          'It matches the standard university Calculus 3 sequence: 3D vectors and space curves, partial derivatives and Lagrange multipliers, multiple integrals with Jacobians, and vector calculus ending with Green, Stokes, and the Divergence Theorem.',
      },
      {
        question: 'Do I need Linear Algebra before starting Multivariable and Vector Calculus?',
        answer:
          'Full Linear Algebra is not required to begin, since dot products, cross products, and $2 \\times 2$ or $3 \\times 3$ determinants are built into the early units. Taking Linear Algebra alongside or beforehand does make Jacobians and Hessian matrices feel more natural.',
      },
      {
        question:
          'Why do Green, Stokes, and the Divergence Theorem all look like generalizations of Calculus 1?',
        answer:
          'Each theorem relates an integral of a derivative-like quantity over an interior region to the original function evaluated on the region boundary. Together they extend the Fundamental Theorem of Calculus from intervals to curves, surfaces, and 3D solids.',
      },
      {
        question:
          'What prerequisite skills from Calculus 1 and 2 matter most in Multivariable Calculus?',
        answer:
          'Fluent chain rule differentiation, $u$-substitution, integration by parts, parametric equations, and polar coordinates carry the heaviest load. Reviewing 2D polar curves before Unit 4 makes cylindrical and spherical bounds much easier to set up.',
      },
    ],
  },

  'linear-algebra': {
    courseSlug: 'linear-algebra',
    updatedAt: '2026-12-21',
    seoTitle: 'Linear Algebra (Undergraduate): Open Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Linear Algebra syllabus covering Gaussian elimination, vector spaces, eigenvalues, orthogonality, the Spectral Theorem, and SVD.',
    excerpt:
      'Linear algebra connects concrete systems of equations like $A\\mathbf{x} = \\mathbf{b}$ to the geometry of vector spaces, linear maps, and matrix factorizations. This syllabus balances computational methods with gently scaffolded proofs from Gaussian elimination and Rank-Nullity through eigenvalues, orthogonality, and Singular Value Decomposition.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Linear systems, Gaussian elimination, and LU factorization',
        description:
          'Solve $A\\mathbf{x} = \\mathbf{b}$ systematically with row reduction and echelon forms, manipulate matrix algebra, factor matrices via LU decomposition, and link solvability through the Invertible Matrix Theorem.',
      },
      {
        unitNumber: 2,
        title: 'Vector spaces, basis, and dimension',
        description:
          'Verify subspace axioms with structured proofs and analyze spanning sets, linear independence, bases, coordinate vectors, and dimension across $\\mathbb{R}^n$ and function spaces.',
      },
      {
        unitNumber: 3,
        title: 'Linear transformations and change of basis',
        description:
          'Represent linear maps as matrices, compute kernels and ranges, apply the Rank-Nullity Theorem, and relate equivalent descriptions of the same operator via similarity $B = P^{-1}AP$.',
      },
      {
        unitNumber: 4,
        title: 'Inner products, Gram-Schmidt, and least squares',
        description:
          'Build orthonormal bases with the Gram-Schmidt process, project vectors onto subspaces, and solve overdetermined data-fitting systems using orthogonal least-squares projections.',
      },
      {
        unitNumber: 5,
        title: 'Determinants, eigenvalues, and diagonalization',
        description:
          'Interpret determinants geometrically as signed volume scaling, compute eigenvalues and eigenspaces from characteristic polynomials, and diagonalize matrices when a full eigenbasis exists.',
      },
      {
        unitNumber: 6,
        title: 'The Spectral Theorem and Singular Value Decomposition',
        description:
          'Orthogonally diagonalize real symmetric matrices via the Spectral Theorem and extend matrix decomposition to arbitrary rectangular matrices through the Singular Value Decomposition (SVD).',
      },
    ],
    milestones: [
      'Proves whether a subset forms a subspace and determines bases and dimensions for column spaces, row spaces, and null spaces.',
      'Connects matrix invertibility across pivot counts, determinant values, trivial null spaces, and linear independence.',
      'Constructs orthonormal bases with Gram-Schmidt and solves inconsistent linear systems via least-squares projection.',
      'Computes eigenvalues, diagonalizes eligible operators, and factors rectangular matrices with Singular Value Decomposition.',
    ],
    misconceptions: [
      {
        title: 'Assuming pairwise non-multiples guarantee linear independence',
        explanation:
          'Checking that no vector is a scalar multiple of another only tests pairs, not whole sets. In $\\mathbb{R}^3$, three vectors where $\\mathbf{v}_3 = \\mathbf{v}_1 + \\mathbf{v}_2$ have no collinear pairs yet still lie trapped in one flat plane.',
      },
      {
        title: 'Expecting matrix multiplication to commute',
        explanation:
          'Because real numbers satisfy $ab = ba$, students frequently swap matrix order during algebraic simplification. Matrix multiplication composes transformations, and rotating 90 degrees before reflecting across an axis produces a different result than reversing the order.',
      },
      {
        title: 'Treating an eigenvector as a single fixed arrow',
        explanation:
          'Computing one basis eigenvector from $(A - \\lambda I)\\mathbf{v} = \\mathbf{0}$ can make it look unique. Every nonzero scalar multiple $c\\mathbf{v}$ stays on the same invariant line and shares the exact same eigenvalue.',
      },
      {
        title: 'Attempting to invert a matrix with determinant zero',
        explanation:
          'When $\\det(A) = 0$, the transformation flattens space onto a lower-dimensional subspace and maps infinitely many inputs to zero. Once distinct inputs collapse together, no inverse map can uniquely undo the transformation.',
      },
    ],
    faqs: [
      {
        question: 'Can I study undergraduate Linear Algebra before taking Calculus 2 or 3?',
        answer:
          'Yes. Precalculus fluency with functions, geometry, and algebra is enough to start Linear Algebra. Calculus examples occasionally appear as illustrations of function spaces, so Differential Calculus helps slightly, though it is optional.',
      },
      {
        question: 'Does this Linear Algebra syllabus cover both computation and proofs?',
        answer:
          'Yes. It starts with concrete row reduction and matrix operations, introduces proof techniques gently during vector spaces and Rank-Nullity, and culminates in the Spectral Theorem and Singular Value Decomposition.',
      },
      {
        question:
          'Why is Singular Value Decomposition (SVD) included at the end of Linear Algebra?',
        answer:
          'Standard diagonalization only works for certain square matrices, whereas SVD works for every real or complex matrix of any shape. That generality makes SVD the backbone of principal component analysis, low-rank compression, and numerical solvers.',
      },
      {
        question: 'How does Linear Algebra differ from high school matrix calculations?',
        answer:
          'High school algebra usually treats matrices as tables of numbers for solving $2 \\times 2$ or $3 \\times 3$ equations. College Linear Algebra reframes matrices as geometric linear transformations between vector spaces, revealing structure through rank, orthogonality, and eigenvalues.',
      },
    ],
  },

  'ordinary-differential-equations': {
    courseSlug: 'ordinary-differential-equations',
    updatedAt: '2026-12-21',
    seoTitle: 'Ordinary Differential Equations (ODE) Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Ordinary Differential Equations syllabus: first-order ODEs, second-order linear equations, phase portraits, Laplace transforms, and series.',
    excerpt:
      'Differential equations translate physical laws about rates of change into trajectories over time, from damped springs to predator-prey populations. This syllabus combines exact solution techniques, matrix phase-plane stability analysis, Laplace transforms, and power series around singular points.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'First-order ODEs and existence-uniqueness',
        description:
          'Solve separable, linear integrating-factor, and exact first-order equations while using the Picard-Lindelof theorem to determine when an initial value problem has a unique local solution.',
      },
      {
        unitNumber: 2,
        title: 'Higher-order linear differential equations',
        description:
          'Analyze homogeneous and non-homogeneous constant-coefficient ODEs using characteristic polynomials, undetermined coefficients, variation of parameters, and mechanical oscillation models.',
      },
      {
        unitNumber: 3,
        title: 'Linear systems, phase portraits, and nonlinear stability',
        description:
          "Solve matrix systems $\\mathbf{x}' = A\\mathbf{x}$ with eigenvalues, classify nodes, saddles, spirals, and centers on the phase plane, and linearize autonomous nonlinear systems like the pendulum and Lotka-Volterra models via the Jacobian.",
      },
      {
        unitNumber: 4,
        title: 'Laplace transforms and discontinuous forcing',
        description:
          'Transform initial value problems into algebraic equations using Laplace properties, step functions, Dirac delta impulses, and the Convolution Theorem.',
      },
      {
        unitNumber: 5,
        title: 'Power series solutions and the Frobenius method',
        description:
          'Construct series solutions around ordinary points and apply the Frobenius method near regular singular points when elementary closed-form solutions do not exist.',
      },
    ],
    milestones: [
      'Selects and applies separable, integrating-factor, or exact methods to solve first-order initial value problems and checks uniqueness conditions.',
      'Classifies equilibrium stability for $2 \\times 2$ linear systems and sketches phase portraits for linearized nonlinear autonomous models.',
      'Solves non-homogeneous linear ODEs with piecewise or impulse forcing using Laplace transforms and convolution.',
      'Derives recurrence relations for power series and Frobenius solutions near ordinary and regular singular points.',
    ],
    misconceptions: [
      {
        title: 'Applying linear superposition to nonlinear ODEs',
        explanation:
          "Because sums of solutions solve homogeneous linear equations, learners sometimes add two solutions of a nonlinear equation like $y' = y^2$. Nonlinear terms generate cross products, so sums of solutions almost never satisfy the equation.",
      },
      {
        title: 'Confusing an equilibrium solution with a zero of y(t)',
        explanation:
          "An equilibrium is a constant state where the derivative $y'(t)$ equals zero for all time, not a momentary crossing where $y(t) = 0$. Checking where the rate of change vanishes locates true resting states on a phase line.",
      },
      {
        title: 'Dropping the unit step shift when inverting Laplace transforms',
        explanation:
          'When inverting $e^{-cs}F(s)$, writing $f(t - c)$ alone turns the shifted curve on for all $t \\ge 0$ instead of waiting until $t = c$. Multiplying by the delayed step function $u_c(t)$ keeps the response switched off before the trigger time.',
      },
      {
        title: 'Mixing up saddle points and unstable nodes in the trace-determinant plane',
        explanation:
          'Both equilibria are unstable, so learners sometimes lump them together without checking eigenvalue signs. A negative determinant guarantees opposite-sign real eigenvalues (a saddle with incoming and outgoing directions), whereas a positive determinant with positive trace produces an unstable node or spiral.',
      },
    ],
    faqs: [
      {
        question:
          'Why is Linear Algebra listed as a prerequisite for Ordinary Differential Equations?',
        answer:
          "Linear differential operators behave like linear maps, and coupled systems $\\mathbf{x}' = A\\mathbf{x}$ rely directly on eigenvalues, eigenvectors, and matrix exponentials. Knowing basic vector spaces and $2 \\times 2$ eigenvalues makes Unit 3 much clearer.",
      },
      {
        question: 'Do I need Multivariable Calculus before taking Ordinary Differential Equations?',
        answer:
          'Multivariable Calculus is helpful for exact equations and nonlinear Jacobian matrices, though not strictly mandatory. The few partial derivatives needed for testing exactness and computing $2 \\times 2$ Jacobians are introduced cleanly inside the course.',
      },
      {
        question:
          'When should you use Laplace transforms instead of undetermined coefficients in ODEs?',
        answer:
          'Undetermined coefficients is faster for smooth sine, cosine, polynomial, or exponential forcing. Laplace transforms shine when the forcing switches on and off in pieces, contains sharp Dirac delta impulses, or must incorporate initial conditions directly.',
      },
      {
        question: 'Why do ODE courses emphasize phase portraits when exact formulas exist?',
        answer:
          'Most realistic nonlinear differential equations have no elementary closed-form formula. Phase portraits and Jacobian linearization still reveal long-term stability, oscillations, and tipping points without needing an explicit formula for $y(t)$.',
      },
    ],
  },

  'mathematical-logic-set-theory': {
    courseSlug: 'mathematical-logic-set-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Proof, Logic & Set Theory Open Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Proof, Logic, and Set Theory syllabus: proof strategies, relations, induction, Cantor cardinality, ZFC axioms, and Completeness.',
    excerpt:
      'Transitioning from computational calculus to upper-division mathematics requires reading and writing airtight logical arguments. This syllabus serves as a bridge to higher math before advancing into Cantor cardinality, axiomatic ZFC set theory, transfinite induction, and formal first-order logic.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Propositional logic, quantifiers, and proof strategies',
        description:
          'Translate mathematical claims using connectives and nested quantifiers, negate quantified statements accurately, and practice direct, contrapositive, contradiction, biconditional, and counterexample proofs.',
      },
      {
        unitNumber: 2,
        title: 'Sets, relations, partitions, and functions',
        description:
          'Work with indexed families, equivalence relations, quotient sets, and partial orders, and prove properties of injective, surjective, and bijective functions alongside set images and preimages.',
      },
      {
        unitNumber: 3,
        title: 'Mathematical induction and structural recursion',
        description:
          'Prove statements across the natural numbers and recursive structures using weak induction, strong induction, and the Well-Ordering Principle on divisibility and parity problems.',
      },
      {
        unitNumber: 4,
        title: 'Cardinality, diagonalization, and naive set paradoxes',
        description:
          "Compare infinite set sizes with bijections, prove uncountability via Cantor's diagonalization, apply the Schroder-Bernstein Theorem, and see how Russell's paradox motivates formal axioms.",
      },
      {
        unitNumber: 5,
        title: "Axiomatic ZFC set theory, ordinals, and Zorn's Lemma",
        description:
          "Examine the Zermelo-Fraenkel axioms with Choice, build Von Neumann ordinals and cardinal arithmetic, and apply transfinite induction alongside Zorn's Lemma and the Well-Ordering Theorem.",
      },
      {
        unitNumber: 6,
        title: 'Formal first-order logic, soundness, and completeness',
        description:
          "Separate syntactic derivations from semantic truth across models, build natural deduction proofs, and study Godel's Completeness Theorem and the Compactness Theorem.",
      },
    ],
    milestones: [
      'Writes clear direct, contrapositive, contradiction, and strong induction proofs with accurate quantifier negation.',
      'Constructs quotient sets from equivalence relations and proves bijection and preimage identities cleanly.',
      'Establishes countability or uncountability using Cantor diagonalization and the Schroder-Bernstein Theorem.',
      "Applies Zorn's Lemma and transfinite induction and distinguishes syntactic provability from semantic validity in first-order logic.",
    ],
    misconceptions: [
      {
        title: 'Swapping universal and existential quantifier order',
        explanation:
          'Learners often read "for every $x$ there exists $y$" as interchangeable with "there exists $y$ for every $x$." Every person having a birthday is true, whereas a single calendar date serving as everyone\'s birthday is false.',
      },
      {
        title: 'Negating a universal implication without producing a counterexample',
        explanation:
          'Students frequently negate "for all $x$, if $A(x)$ then $B(x)$" as "for all $x$, if $A(x)$ then not $B(x)$." Disproving a universal implication only requires one witness $x$ where $A(x)$ holds and $B(x)$ fails.',
      },
      {
        title: 'Assuming any verbal property defines a valid set',
        explanation:
          "Unrestricted set comprehension breaks down on the collection of all sets that do not contain themselves, yielding Russell's paradox. In ZFC, Specification builds subsets only from an already existing set.",
      },
      {
        title: 'Conflating syntactic provability with semantic truth',
        explanation:
          'Because completeness links the two in first-order logic, learners sometimes treat formal derivation rules and truth in all structures as identical definitions. Derivability tracks symbol rules inside a proof system, while validity checks every mathematical model.',
      },
    ],
    faqs: [
      {
        question:
          'Is Foundations of Proof, Logic & Set Theory meant as a bridge course before Real Analysis and Abstract Algebra?',
        answer:
          'Yes. Units 1 through 4 provide a full transition-to-proof bridge covering quantifiers, proof strategies, equivalence relations, functions, induction, and cardinality before Units 5 and 6 go deeper into ZFC and formal logic.',
      },
      {
        question:
          'Do I need prior experience writing formal proofs before starting this Logic and Set Theory syllabus?',
        answer:
          'No prior proof course is required. Calculus or Precalculus maturity is enough because Unit 1 teaches logical structure, quantifier negation, and standard proof templates from scratch.',
      },
      {
        question:
          "Why does axiomatic ZFC set theory care about the Axiom of Choice and Zorn's Lemma?",
        answer:
          "Many major theorems across algebra, analysis, and topology, such as every vector space having a basis or every ring with unity having a maximal ideal, rely on Zorn's Lemma, which is equivalent to the Axiom of Choice.",
      },
      {
        question:
          "How is Godel's Completeness Theorem in Unit 6 different from Godel's Incompleteness Theorems?",
        answer:
          'Completeness says first-order logic has a deduction system strong enough to prove every sentence true in all models. Incompleteness applies to specific arithmetic axiom systems, showing no consistent computable set of axioms decides every truth about the natural numbers.',
      },
    ],
  },

  'partial-differential-equations': {
    courseSlug: 'partial-differential-equations',
    updatedAt: '2026-12-21',
    seoTitle: 'Partial Differential Equations (PDE) Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Partial Differential Equations syllabus: heat, wave, and Laplace equations, characteristics, Fourier series, and Green functions.',
    excerpt:
      'Partial differential equations govern quantities that vary across both space and time, including heat diffusion, vibrating strings, and electrostatic potentials. This syllabus develops geometric characteristics, orthogonal Fourier expansions, Sturm-Liouville theory, and Green functions for bounded and unbounded domains.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Classification of second-order linear PDEs',
        description:
          'Distinguish elliptic (Laplace), parabolic (heat), and hyperbolic (wave) equations by their canonical forms, physical conservation laws, and well-posed boundary or initial data.',
      },
      {
        unitNumber: 2,
        title: 'First-order PDEs and the method of characteristics',
        description:
          'Trace information flow along characteristic curves to solve linear transport equations and quasi-linear conservation laws, including shock formation when characteristics cross.',
      },
      {
        unitNumber: 3,
        title: 'Separation of variables and Fourier series on bounded domains',
        description:
          'Decompose boundary value problems for the 1D heat, wave, and 2D Laplace equations into eigenmodes and match initial data with orthogonal sine, cosine, and full Fourier series.',
      },
      {
        unitNumber: 4,
        title: 'Sturm-Liouville eigenvalue theory',
        description:
          'Generalize Fourier orthogonality to self-adjoint Sturm-Liouville operators, establish real eigenvalues and orthogonal eigenfunctions, and expand solutions in generalized Fourier series.',
      },
      {
        unitNumber: 5,
        title: 'Green functions and Fourier transforms on infinite domains',
        description:
          'Solve PDEs on unbounded regions using Fourier transforms and construct fundamental solutions and Green functions for Poisson, heat, and wave operators.',
      },
    ],
    milestones: [
      'Classifies second-order linear PDEs as elliptic, parabolic, or hyperbolic and pairs each type with appropriate boundary and initial conditions.',
      'Solves first-order transport and quasi-linear PDEs along characteristic curves and detects where shocks form.',
      'Applies separation of variables and Fourier series to solve heat, wave, and Laplace problems with Dirichlet or Neumann boundary conditions.',
      'Uses Sturm-Liouville orthogonality, Fourier transforms, and Green functions to represent solutions on finite and infinite domains.',
    ],
    misconceptions: [
      {
        title: 'Expecting the wave equation to smooth sharp corners like the heat equation',
        explanation:
          'Heat diffusion instantaneously smooths rough initial profiles for any positive time, so learners often expect every PDE to do the same. In contrast, the wave equation transports corners and jumps faithfully along characteristic lines without smoothing them away.',
      },
      {
        title: 'Reading a zero Neumann boundary condition as zero temperature',
        explanation:
          'Setting the normal derivative to zero means zero heat flux across an insulated wall, not a boundary clamped at zero degrees. Zero value on the boundary is a Dirichlet condition, while zero slope is a Neumann condition.',
      },
      {
        title: 'Picking the wrong sign for the separation constant',
        explanation:
          'When separating variables on a rod with zero endpoints, guessing a positive sign produces hyperbolic sine and cosine functions that cannot vanish at both ends. Checking all three sign cases systematically reveals why only oscillatory sine modes fit.',
      },
      {
        title: 'Ignoring phase inversion when waves reflect off fixed ends',
        explanation:
          "In d'Alembert solutions on a finite string, clamping the endpoints forces the odd periodic extension of the initial profile. That reflection flips an incoming pulse upside down at a fixed boundary rather than bouncing it upright.",
      },
    ],
    faqs: [
      {
        question:
          'What courses should I finish before studying undergraduate Partial Differential Equations?',
        answer:
          'You should be comfortable with Multivariable Calculus, Ordinary Differential Equations, and basic Linear Algebra. Separation of variables reduces a PDE into coupled ODEs, and Fourier series behave like orthogonal projections in an inner product space.',
      },
      {
        question:
          'Why do undergraduate PDE courses center on the heat, wave, and Laplace equations?',
        answer:
          'Those three equations represent the canonical prototypes of parabolic, hyperbolic, and elliptic behavior. Mastering their boundary data, smoothing properties, and solution methods equips you to analyze a wide range of linear physical models.',
      },
      {
        question: 'How does Sturm-Liouville theory connect to standard Fourier series in PDEs?',
        answer:
          'Standard sine and cosine series come from the simplest Sturm-Liouville problem with constant coefficients on a line segment. Sturm-Liouville theory explains why Bessel functions, Legendre polynomials, and other non-trigonometric eigenmodes inherit the same orthogonality.',
      },
      {
        question: 'When do you use Fourier transforms instead of Fourier series for a PDE?',
        answer:
          'Fourier series decompose functions on a bounded interval with discrete frequencies set by the boundary length. When the spatial domain is the entire real line or half-line, those discrete frequencies merge into a continuous spectrum handled by the Fourier transform.',
      },
    ],
  },

  'real-analysis': {
    courseSlug: 'real-analysis',
    updatedAt: '2026-12-21',
    seoTitle: 'Real Analysis (Undergraduate): Open Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Real Analysis syllabus covering completeness, metric spaces, epsilon-delta continuity, Mean Value Theorem, and uniform convergence.',
    excerpt:
      'Real analysis rebuilds single-variable calculus from the axioms of the real number system so every limit, derivative, and integral rests on proof rather than geometric intuition alone. This syllabus moves from completeness and metric-space compactness through $\\varepsilon$-$\\delta$ continuity, uniform convergence, and Riemann-Stieltjes integration.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Constructing the real numbers and completeness',
        description:
          'Establish the ordered field axioms, construct $\\mathbb{R}$ via Dedekind cuts or Cauchy sequences, and apply the Least Upper Bound property and Archimedean property to prove fundamental existence results.',
      },
      {
        unitNumber: 2,
        title: 'Metric space topology, compactness, and connectedness',
        description:
          'Analyze open and closed balls, limit points, closures, connected sets, and compact sets in metric spaces, culminating in the Heine-Borel characterization in $\\mathbb{R}^n$.',
      },
      {
        unitNumber: 3,
        title: 'Sequences, Cauchy convergence, and numerical series',
        description:
          'Prove sequence convergence with $\\varepsilon$-$N$ arguments, Bolzano-Weierstrass, $\\limsup$ and $\\liminf$, and the Cauchy criterion, then test absolute and conditional series convergence.',
      },
      {
        unitNumber: 4,
        title: 'Continuity, uniform continuity, and global theorems',
        description:
          'Characterize continuous maps via $\\varepsilon$-$\\delta$ and open preimages, separate pointwise from uniform continuity, and prove the Extreme Value and Intermediate Value Theorems.',
      },
      {
        unitNumber: 5,
        title: 'Rigorous differentiation and Taylor remainders',
        description:
          "Derive differentiation rules directly from limits and prove Rolle's Theorem, the Mean Value Theorem, Cauchy's generalized MVT (justifying L'Hopital's Rule), and Taylor's Theorem with remainder.",
      },
      {
        unitNumber: 6,
        title: 'Sequences and series of functions',
        description:
          'Contrast pointwise and uniform convergence, apply the Weierstrass $M$-test, and determine exact conditions permitting interchange of limits with continuity, derivatives, and integrals.',
      },
      {
        unitNumber: 7,
        title: 'Riemann-Stieltjes integration and the Fundamental Theorem',
        description:
          'Construct upper and lower Darboux and Riemann-Stieltjes sums, characterize integrable functions, and prove both parts of the Fundamental Theorem of Calculus rigorously.',
      },
    ],
    milestones: [
      'Writes clean $\\varepsilon$-$N$ and $\\varepsilon$-$\\delta$ proofs for limits, continuity, uniform continuity, and Cauchy sequences.',
      'Applies completeness, compactness, and connectedness to prove the Bolzano-Weierstrass, Extreme Value, and Intermediate Value Theorems.',
      "Proves the Mean Value Theorem, Taylor's Theorem, and rigorous limit-interchange criteria under uniform convergence.",
      'Verifies integrability via Riemann-Stieltjes sums and proves the Fundamental Theorem of Calculus from definitions.',
    ],
    misconceptions: [
      {
        title: 'Swapping quantifiers between continuity and uniform continuity',
        explanation:
          'Ordinary continuity lets $\\delta$ shrink depending on both $\\varepsilon$ and the chosen point $x$, whereas uniform continuity demands one $\\delta$ that works simultaneously across the whole domain. On $(0, 1)$, $f(x) = \\frac{1}{x}$ is continuous everywhere yet fails uniform continuity near zero.',
      },
      {
        title: 'Assuming the pointwise limit of continuous functions stays continuous',
        explanation:
          'Each function $f_n(x) = x^n$ on $[0, 1]$ is smooth and continuous, yet the pointwise limit drops to 0 on $[0, 1)$ and jumps to 1 at $x = 1$. Uniform convergence is the extra hypothesis needed to preserve continuity in the limit.',
      },
      {
        title: 'Treating an infinite union of compact sets as compact',
        explanation:
          'Finite unions of compact sets remain compact, so learners sometimes extend that property to countable unions. The nested intervals $[-1 + \\frac{1}{n}, 1 - \\frac{1}{n}]$ are all compact, yet their infinite union is the open non-compact interval $(-1, 1)$.',
      },
      {
        title: 'Equating closed and bounded with compact in every metric space',
        explanation:
          'The Heine-Borel Theorem holds in Euclidean space $\\mathbb{R}^n$, not in arbitrary metric spaces. In discrete or infinite-dimensional normed spaces, the closed unit ball is closed and bounded without being compact.',
      },
    ],
    faqs: [
      {
        question: 'What prerequisites should I complete before attempting Real Analysis?',
        answer:
          'Finish Single-Variable Integral Calculus and a transition-to-proof course such as Foundations of Proof, Logic & Set Theory. Real Analysis assumes you already know how to negate nested quantifiers and structure contradiction or induction proofs.',
      },
      {
        question: 'Why is Real Analysis considered a turning point in undergraduate math?',
        answer:
          'Earlier calculus courses teach computational procedures while taking completeness and limit interchange on faith. Real Analysis asks you to prove why those theorems hold and to discover subtle counterexamples where calculus intuition breaks.',
      },
      {
        question: 'How does this Real Analysis syllabus prepare students for Measure Theory?',
        answer:
          'Units 1 through 7 build metric-space topology, uniform convergence, and Riemann-Stieltjes integration. Seeing where Riemann integration fails under pointwise limits directly motivates Lebesgue measure and integration in Stage 6.',
      },
      {
        question:
          'Why does Real Analysis spend a whole unit on pointwise versus uniform convergence?',
        answer:
          'Power series, Fourier series, and differential equation approximations all rely on differentiating or integrating infinite sums term by term. Uniform convergence supplies the sharp boundary separating valid limit interchanges from false ones.',
      },
    ],
  },

  'complex-analysis': {
    courseSlug: 'complex-analysis',
    updatedAt: '2026-12-21',
    seoTitle: 'Complex Analysis (Undergraduate): Open Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Complex Analysis syllabus covering Cauchy-Riemann equations, contour integration, Laurent series, residues, and conformal mappings.',
    excerpt:
      'Differentiability in the complex plane is far more rigid than real differentiability: a single complex derivative forces infinite smoothness and local power-series expansion. This syllabus develops holomorphic functions, Cauchy integral theory, Laurent series, residue calculus for real integrals, and conformal geometry.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Holomorphic functions and the Cauchy-Riemann equations',
        description:
          'Define complex differentiation in $\\mathbb{C}$, derive the Cauchy-Riemann conditions linking real and imaginary parts, and construct harmonic conjugates for 2D potential problems.',
      },
      {
        unitNumber: 2,
        title: 'Complex contour integration and Cauchy theorems',
        description:
          'Integrate along paths in the complex plane and prove the Cauchy-Goursat Theorem, Cauchy Integral Formula, and Cauchy differentiation formulas showing holomorphic functions are infinitely differentiable.',
      },
      {
        unitNumber: 3,
        title: 'Power series, analytic continuation, and Laurent expansions',
        description:
          'Compute radii of convergence, expand analytic functions in Taylor series, extend domains via analytic continuation, and derive Laurent series on concentric annuli.',
      },
      {
        unitNumber: 4,
        title: 'Classification of isolated singularities',
        description:
          'Distinguish removable singularities, poles of finite order, and essential singularities using Laurent principal parts, Casorati-Weierstrass, and Picard Great Theorem.',
      },
      {
        unitNumber: 5,
        title: 'The Residue Theorem and real improper integrals',
        description:
          'Calculate residues at simple and higher-order poles and design indented or semicircular contours to evaluate real trigonometric and improper integrals.',
      },
      {
        unitNumber: 6,
        title: 'Conformal mappings, Mobius maps, and rigidity theorems',
        description:
          'Map planar regions with angle-preserving Mobius transformations, apply the Maximum Modulus Principle and Schwarz Lemma, and prove the Fundamental Theorem of Algebra via Liouville Theorem.',
      },
    ],
    milestones: [
      'Tests complex differentiability with the Cauchy-Riemann equations and constructs harmonic conjugates.',
      'Expands meromorphic functions into distinct Laurent series across nested annular regions around singularities.',
      'Computes residues and chooses closed contours to evaluate difficult real improper integrals.',
      'Applies Liouville Theorem, the Maximum Modulus Principle, and Mobius maps to geometric and algebraic problems.',
    ],
    misconceptions: [
      {
        title: 'Equating complex differentiability with having real partial derivatives',
        explanation:
          'In $\\mathbb{R}^2$, partial derivatives check only horizontal and vertical slopes, whereas a complex derivative demands the same limit from all directions around a point. That 360-degree constraint forces every holomorphic function to be infinitely smooth and analytic.',
      },
      {
        title: 'Treating complex logarithms and roots as single-valued functions',
        explanation:
          'Manipulating multi-valued expressions like $\\log(z)$ or $z^{1/2}$ with real-number algebra leads to false identities such as $1 = -1$. Choosing an explicit branch cut keeps values consistent and clarifies why contours cannot cross cuts blindly.',
      },
      {
        title: 'Assuming a function has only one Laurent series expansion',
        explanation:
          'Unlike a Taylor series at one center, a Laurent series depends on the specific annulus of convergence. Expanding $\\frac{1}{(z - 1)(z - 2)}$ around the origin yields three completely different series on $|z| < 1$, $1 < |z| < 2$, and $|z| > 2$.',
      },
      {
        title: 'Using the simple-pole residue formula on higher-order poles',
        explanation:
          'Multiplying $f(z)$ by $(z - z_0)$ and taking the limit works only for a pole of order 1. Higher-order poles require either the $(m - 1)$-th derivative formula or extracting the $(z - z_0)^{-1}$ coefficient directly from a Laurent expansion.',
      },
    ],
    faqs: [
      {
        question:
          'Do I need both Multivariable Calculus and Real Analysis before Complex Analysis?',
        answer:
          'Multivariable Calculus supplies line integrals, Green Theorem, and partial derivatives, while Real Analysis supplies rigorous power series and limit arguments. Finishing both makes Cauchy integral proofs and uniform convergence steps straightforward.',
      },
      {
        question: 'How can Complex Analysis evaluate purely real integrals from Calculus 2?',
        answer:
          'By extending a real integrand into the complex plane and closing the real axis with an arc whose integral vanishes at infinity, the Residue Theorem turns a hard real integral into an algebraic sum of residues inside the loop.',
      },
      {
        question: 'Why are branch cuts necessary for complex roots and logarithms?',
        answer:
          'Circling the origin once increases the complex argument by $2\\pi$, which changes the value of $\\log(z)$ by $2\\pi i$ and flips the sign of $\\sqrt{z}$. Removing a ray called a branch cut prevents full loops around the branch point and defines a single-valued holomorphic branch.',
      },
      {
        question: 'Where do conformal mappings appear outside pure mathematics?',
        answer:
          'Because conformal maps preserve angles and map harmonic functions to harmonic functions, they simplify 2D fluid flow, heat steady states, and electrostatics by transforming complicated boundaries into simple half-planes or disks.',
      },
    ],
  },

  'point-set-topology': {
    courseSlug: 'point-set-topology',
    updatedAt: '2026-12-21',
    seoTitle: 'General & Point-Set Topology Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Point-Set Topology syllabus covering open sets, product and quotient spaces, connectedness, compactness, Tychonoff, and Urysohn Lemma.',
    excerpt:
      'Point-set topology strips continuity, convergence, and nearness down to open sets alone, without requiring a distance formula. This syllabus builds topological spaces, subspace/product/quotient constructions, connectedness, compactness, and the separation axioms that underpin modern geometry and analysis.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Topological spaces, bases, closure, and boundary',
        description:
          'Define topologies via open-set axioms, generate spaces from bases and subbases, and prove core identities for interior, closure, limit points, and boundary operators.',
      },
      {
        unitNumber: 2,
        title: 'Subspace, product, and quotient constructions',
        description:
          'Build new spaces from old ones using induced subspace topologies, finite and infinite product topologies, and quotient identifications that glue polygons into tori or Mobius strips.',
      },
      {
        unitNumber: 3,
        title: 'Continuous maps, homeomorphisms, and invariants',
        description:
          'Characterize continuity through open preimages, distinguish open and closed maps from continuous maps, and prove spaces are non-homeomorphic using topological invariants.',
      },
      {
        unitNumber: 4,
        title: 'Connectedness, path-connectedness, and components',
        description:
          'Separate connectedness from path-connectedness with classic examples like the topologist sine curve, analyze connected components, and study local connectedness.',
      },
      {
        unitNumber: 5,
        title: 'Compactness and Tychonoff Theorem',
        description:
          'Work with open-cover compactness, compare sequential and limit-point compactness, prove tube-lemma results, and study Tychonoff Theorem for arbitrary products of compact spaces.',
      },
      {
        unitNumber: 6,
        title: 'Separation axioms, Urysohn Lemma, and Tietze Extension',
        description:
          'Navigate the $T_0$ through $T_4$ separation hierarchy (Hausdorff, Regular, Normal) and construct continuous separating and extending functions via Urysohn Lemma and the Tietze Extension Theorem.',
      },
    ],
    milestones: [
      'Verifies continuity, openness, and homeomorphisms directly from open-set preimages and bases.',
      'Constructs quotient spaces such as tori, projective planes, and Mobius strips using universal mapping properties.',
      'Proves compactness and connectedness properties and explains why the product topology makes Tychonoff Theorem hold.',
      'Distinguishes $T_1$, Hausdorff, Regular, and Normal spaces with counterexamples and applies Urysohn Lemma.',
    ],
    misconceptions: [
      {
        title: 'Treating open and closed sets as mutually exclusive opposites',
        explanation:
          'In everyday language doors are either open or closed, so students expect the same of subsets. In every topological space, the empty set and the whole space are both open and closed, while intervals like $[0, 1)$ in $\\mathbb{R}$ are neither.',
      },
      {
        title: 'Checking continuity by mapping open sets forward instead of pulling back',
        explanation:
          'A continuous map does not need to send open sets to open sets: $f(x) = x^2$ maps the open interval $(-1, 1)$ to $[0, 1)$, which is not open in $\\mathbb{R}$. Continuity always checks that the preimage of every open set in the codomain is open in the domain.',
      },
      {
        title: 'Assuming sequences detect closure and continuity in every topological space',
        explanation:
          'Metric-space intuition from Real Analysis suggests checking sequences is always enough. In non-metrizable spaces such as the cocountable topology or uncountable products, sequences miss limit points and general nets or neighborhoods are required.',
      },
      {
        title: 'Confusing the box topology with the product topology on infinite products',
        explanation:
          'For finite products the two topologies match, hiding the difference. On an infinite product, restricting infinitely many coordinates in the box topology breaks both componentwise continuity checks and Tychonoff compactness.',
      },
    ],
    faqs: [
      {
        question: 'Why should I study Real Analysis before taking Point-Set Topology?',
        answer:
          'Real Analysis builds concrete intuition for open sets, compactness, and continuity inside metric spaces like $\\mathbb{R}^n$. Point-Set Topology abstracts those exact ideas to non-metric settings, so having metric examples ready makes every axiom meaningful.',
      },
      {
        question: 'How is Point-Set Topology different from Algebraic Topology?',
        answer:
          'Point-Set Topology develops the foundational language of open sets, compactness, connectedness, quotients, and separation axioms. Algebraic Topology builds on that foundation by assigning groups like fundamental groups and homology to spaces to classify shapes.',
      },
      {
        question:
          'Why do topologists prefer the product topology over the box topology for infinite products?',
        answer:
          'In the product topology, a map into a product is continuous precisely when each coordinate map is continuous, and any product of compact spaces stays compact by Tychonoff Theorem. Both vital properties fail in the box topology.',
      },
      {
        question: 'What is the purpose of separation axioms like Hausdorff and Normal in topology?',
        answer:
          'Without separation axioms, a sequence can converge to multiple limits at once or distinct points can be topologically indistinguishable. Hausdorff spaces restore unique limits, while Normal spaces admit rich families of continuous real-valued functions via Urysohn Lemma.',
      },
    ],
  },

  'differential-geometry': {
    courseSlug: 'differential-geometry',
    updatedAt: '2026-12-21',
    seoTitle: 'Differential Geometry (Undergraduate) Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Differential Geometry syllabus covering space curves, First and Second Fundamental Forms, Gaussian curvature, geodesics, and Gauss-Bonnet.',
    excerpt:
      "Differential geometry applies multivariable calculus and linear algebra to measure how curves twist in space and how surfaces bend both extrinsically and intrinsically. This syllabus progresses from Frenet-Serret frames and fundamental forms to Gauss's Theorema Egregium, parallel transport, and the Gauss-Bonnet Theorem.",
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Local theory of curves in R^3',
        description:
          'Reparameterize space curves by arc length, compute curvature and torsion, and derive the Frenet-Serret equations governing how the tangent-normal-binormal frame moves.',
      },
      {
        unitNumber: 2,
        title: 'Regular surfaces and the First Fundamental Form',
        description:
          'Describe smooth surfaces with coordinate charts and tangent planes, and compute arc lengths, angles, and surface areas directly from the metric coefficients of the First Fundamental Form.',
      },
      {
        unitNumber: 3,
        title: 'The Gauss map, Second Fundamental Form, and curvatures',
        description:
          'Measure how a surface bends inside $\\mathbb{R}^3$ via the shape operator and Second Fundamental Form to obtain principal curvatures, Gaussian curvature $K$, and mean curvature $H$.',
      },
      {
        unitNumber: 4,
        title: 'Gauss Theorema Egregium and intrinsic geometry',
        description:
          'Prove that Gaussian curvature depends solely on the First Fundamental Form, explaining why isometries preserve $K$ and why a sphere cannot be flattened onto a map without distortion.',
      },
      {
        unitNumber: 5,
        title: 'Covariant derivatives, parallel transport, and geodesics',
        description:
          'Differentiate tangent vector fields intrinsically, transport vectors along loops to observe holonomy, and solve geodesic equations for locally shortest paths on curved surfaces.',
      },
      {
        unitNumber: 6,
        title: 'The Gauss-Bonnet Theorem',
        description:
          'Unite local geometry and global topology by proving and applying the Gauss-Bonnet Theorem connecting total Gaussian and geodesic curvature to the Euler characteristic.',
      },
    ],
    milestones: [
      'Computes curvature, torsion, and Frenet-Serret frames for regular space curves.',
      'Calculates First and Second Fundamental Forms, principal curvatures, Gaussian curvature, and mean curvature for parametric surfaces.',
      'Explains Gauss Theorema Egregium and determines whether two surfaces can be locally isometric.',
      'Computes parallel transport holonomy, solves basic geodesic equations, and applies Gauss-Bonnet to compact surfaces.',
    ],
    misconceptions: [
      {
        title: 'Thinking a cylinder has nonzero Gaussian curvature because it looks bent',
        explanation:
          'A cylinder curves visibly in 3D space, so students expect $K > 0$. Because one principal curvature along the straight generator line is 0, the product $K = (0)(1/R)$ equals 0, which matches the fact that paper rolls into a cylinder without stretching.',
      },
      {
        title: 'Conflating minimal surfaces (H = 0) with flat surfaces (K = 0)',
        explanation:
          'Zero mean curvature means the two principal curvatures cancel in opposite directions, not that both are zero. A soap-film catenoid has $H = 0$ everywhere while bending into a saddle with strictly negative Gaussian curvature $K < 0$.',
      },
      {
        title: 'Expecting geodesics to look straight on a flat map',
        explanation:
          'Geodesics have zero intrinsic acceleration along the surface, not zero curvature in ambient 3D space or on a map projection. Great-circle airline paths look curved on a flat Mercator chart yet are the shortest paths on the sphere.',
      },
      {
        title: 'Treating parallel transport around a loop as path-independent',
        explanation:
          'On a flat plane, carrying a vector parallel around a closed loop brings it back unchanged. On a curved sphere, transporting an arrow around a geodesic triangle rotates it by an angle equal to the enclosed spherical area.',
      },
    ],
    faqs: [
      {
        question: 'What math courses are needed before taking undergraduate Differential Geometry?',
        answer:
          'Multivariable Calculus and Linear Algebra are essential for Jacobians, quadratic forms, and symmetric operators, while Real Analysis strengthens comfort with smooth maps and proofs. Together they make the geometry of surfaces rigorous and clear.',
      },
      {
        question:
          'What is the difference between intrinsic and extrinsic curvature in Differential Geometry?',
        answer:
          'Extrinsic curvature depends on how a surface sits in ambient 3D space, such as bending flat paper into a cylinder. Intrinsic curvature can be measured strictly by an inhabitant living on the surface using distances and angles alone, and Gauss proved $K$ is intrinsic.',
      },
      {
        question:
          'Why is the Gauss-Bonnet Theorem considered the climax of classical Differential Geometry?',
        answer:
          'Gauss-Bonnet shows that integrating local curvature over a compact surface always equals $2\\pi$ times its topological Euler characteristic. Smoothly denting a sphere shifts curvature locally, yet the global total never changes unless you tear or glue handles.',
      },
      {
        question:
          'How does classical Differential Geometry of surfaces lead into Riemannian Geometry?',
        answer:
          'Every major tool in this course, including the metric tensor, Christoffel symbols, covariant derivatives, geodesics, and curvature, generalizes directly from 2D surfaces in $\\mathbb{R}^3$ to abstract $n$-dimensional manifolds in Stage 6 Riemannian Geometry.',
      },
    ],
  },

  'abstract-algebra': {
    courseSlug: 'abstract-algebra',
    updatedAt: '2026-12-21',
    seoTitle: 'Abstract Algebra (Groups & Rings) Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Abstract Algebra syllabus covering group theory, Sylow theorems, rings and ideals, PID/UFD domains, finite fields, and Galois theory.',
    excerpt:
      'Abstract algebra captures shared symmetry and arithmetic patterns across numbers, polynomials, matrices, and geometric figures through axioms for groups, rings, and fields. This syllabus builds from cyclic and symmetric groups through quotient structures, factorization domains, and Galois theory.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Groups, subgroups, cosets, and quotient groups',
        description:
          'Work with cyclic, dihedral, and symmetric groups, partition groups into cosets to prove Lagrange Theorem, and construct quotient groups $G/N$ from normal subgroups.',
      },
      {
        unitNumber: 2,
        title: 'Homomorphisms, group actions, and the Sylow Theorems',
        description:
          'Apply the First Isomorphism Theorem, classify finite abelian groups, count orbits with the Orbit-Stabilizer Theorem, and analyze non-abelian finite groups using the Sylow Theorems.',
      },
      {
        unitNumber: 3,
        title: 'Rings, ideals, and quotient rings',
        description:
          'Explore commutative and non-commutative rings, identify prime and maximal ideals, and connect ring homomorphisms to quotient rings through the First Isomorphism Theorem.',
      },
      {
        unitNumber: 4,
        title: 'Factorization in integral domains (ED, PID, UFD)',
        description:
          'Trace the hierarchy from Euclidean Domains to Principal Ideal Domains and Unique Factorization Domains, seeing exactly where unique prime factorization succeeds and where it fails.',
      },
      {
        unitNumber: 5,
        title: 'Polynomial rings, irreducibility, and field extensions',
        description:
          'Test polynomial irreducibility in $F[x]$ with Gauss Lemma and Eisenstein Criterion, build algebraic extensions and splitting fields, and classify finite fields of prime-power order.',
      },
      {
        unitNumber: 6,
        title: 'Galois theory and solvability by radicals',
        description:
          'Connect intermediate field extensions to subgroups of the Galois group via the Fundamental Theorem of Galois Theory and determine when polynomial equations are solvable by radicals.',
      },
    ],
    milestones: [
      'Constructs quotient groups and rings properly and proves structural equivalences with the First Isomorphism Theorem.',
      'Classifies finite abelian groups and analyzes small finite group structures using group actions and the Sylow Theorems.',
      'Tests polynomial irreducibility via Gauss Lemma and Eisenstein Criterion and constructs finite fields as polynomial quotients.',
      'Computes Galois groups of splitting fields and links subgroup lattices to solvability by radicals.',
    ],
    misconceptions: [
      {
        title: 'Assuming the converse of Lagrange Theorem holds for every divisor',
        explanation:
          'Lagrange Theorem states that subgroup order divides group order, yet a divisor does not guarantee a matching subgroup exists. The alternating group $A_4$ has order 12 and contains no subgroup of order 6.',
      },
      {
        title: 'Equating coset equality aH = bH with element equality a = b',
        explanation:
          'Writing cosets with a single representative makes $aH$ look like a tagged element. In fact $aH = bH$ whenever $a^{-1}b$ lies in $H$, meaning every element of the coset names the exact same equivalence class.',
      },
      {
        title: 'Conflating irreducible and prime elements in non-UFDs',
        explanation:
          'In the integers, irreducible and prime coincide, so learners treat them as synonyms everywhere. Inside $\\mathbb{Z}[\\sqrt{-5}]$, $6 = 2 \\cdot 3 = (1 + \\sqrt{-5})(1 - \\sqrt{-5})$, showing 2 is irreducible without being prime.',
      },
      {
        title: 'Canceling nonzero factors in a ring that contains zero divisors',
        explanation:
          'Assuming $ab = 0$ forces $a = 0$ or $b = 0$ works in integral domains and fields, not in general rings. In $\\mathbb{Z}/12\\mathbb{Z}$, $3 \\cdot 4 = 0$ even though neither 3 nor 4 is zero.',
      },
    ],
    faqs: [
      {
        question:
          'Why are Linear Algebra and Foundations of Proof recommended before Abstract Algebra?',
        answer:
          'Linear Algebra supplies rich concrete examples of homomorphisms, kernels, vector spaces, and matrix groups like $\\operatorname{GL}_n$, while Foundations of Proof prepares you for equivalence classes, quotient sets, and axiomatic proofs.',
      },
      {
        question:
          'What is the main difference between a group, a ring, and a field in Abstract Algebra?',
        answer:
          'A group has one associative operation with identity and inverses, such as symmetries of a square. A ring adds a second distributive operation like integer addition and multiplication, and a field further requires every nonzero element to have a multiplicative inverse.',
      },
      {
        question: 'Why does a subgroup need to be normal to form a quotient group G/N?',
        answer:
          'Multiplying two cosets $(aN)(bN) = (ab)N$ must produce the same result no matter which representatives $a$ and $b$ you pick. Normality guarantees left and right cosets match so the quotient operation is well-defined.',
      },
      {
        question:
          'How does Galois theory prove the quintic equation has no general radical formula?',
        answer:
          "Galois theory maps the symmetries of a polynomial's roots to a finite group. A polynomial is solvable by radicals only when its Galois group is solvable, and the symmetric group $S_5$ fails that condition.",
      },
    ],
  },

  'elementary-number-theory': {
    courseSlug: 'elementary-number-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Elementary Number Theory: Open Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Elementary Number Theory syllabus covering primes, modular arithmetic, CRT, RSA cryptography, quadratic reciprocity, and Pell equations.',
    excerpt:
      'Elementary number theory explores the hidden arithmetic structure of the integers using pure proof rather than heavy analytic machinery. This syllabus moves from divisibility, modular congruences, and RSA public-key encryption through quadratic reciprocity, continued fractions, and Pell equation.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Divisibility, the Euclidean algorithm, and prime factorization',
        description:
          'Compute greatest common divisors with the Euclidean algorithm, express them via Bezout identity, and prove existence and uniqueness in the Fundamental Theorem of Arithmetic.',
      },
      {
        unitNumber: 2,
        title: 'Modular arithmetic, linear Diophantine equations, and CRT',
        description:
          'Solve integer linear equations and modular congruences, find modular inverses when coprime, and recombine simultaneous congruences with the Chinese Remainder Theorem.',
      },
      {
        unitNumber: 3,
        title: 'Multiplicative arithmetic functions and Mobius inversion',
        description:
          'Analyze Euler totient function $\\varphi(n)$, divisor sums, and the Mobius function $\\mu(n)$, using multiplicativity and Mobius inversion to relate divisor-sum identities.',
      },
      {
        unitNumber: 4,
        title: 'Fermat, Euler, primitive roots, and RSA cryptography',
        description:
          'Prove Fermat Little Theorem, Wilson Theorem, and Euler generalization, apply modular exponentiation to RSA encryption, and classify moduli that admit primitive roots.',
      },
      {
        unitNumber: 5,
        title: 'Quadratic residues and the Law of Quadratic Reciprocity',
        description:
          'Determine when $x^2 \\equiv a \\pmod{p}$ has solutions using Euler Criterion, Legendre and Jacobi symbols, and Gauss Law of Quadratic Reciprocity.',
      },
      {
        unitNumber: 6,
        title: 'Continued fractions and Pell equation',
        description:
          'Expand quadratic irrationals into periodic continued fractions and use convergents to generate the fundamental solution and all integer solutions of $x^2 - dy^2 = 1$.',
      },
    ],
    milestones: [
      'Uses the extended Euclidean algorithm and Bezout identity to solve linear Diophantine equations and modular inverses.',
      'Solves simultaneous congruence systems with the Chinese Remainder Theorem and explains the mathematical mechanics of RSA encryption.',
      'Evaluates Legendre and Jacobi symbols cleanly using Euler Criterion and Quadratic Reciprocity.',
      'Computes periodic continued fractions to find fundamental solutions to Pell equations.',
    ],
    misconceptions: [
      {
        title: 'Dividing both sides of a congruence without adjusting the modulus',
        explanation:
          'Canceling a common factor $a$ from $ax \\equiv ay \\pmod{m}$ only leaves the modulus unchanged when $\\gcd(a, m) = 1$. For example, $2 \\cdot 1 \\equiv 2 \\cdot 4 \\pmod{6}$ reduces to $1 \\equiv 4 \\pmod{3}$, dividing the modulus by $\\gcd(2, 6) = 2$.',
      },
      {
        title: 'Assuming every modular ring Z/nZ has a primitive root',
        explanation:
          'Because every prime modulus $p$ has a cyclic unit group, students expect the same for composite moduli. Primitive roots exist only for $n = 2, 4, p^k$, and $2p^k$ with $p$ an odd prime, so $\\mathbb{Z}/8\\mathbb{Z}$ has none.',
      },
      {
        title: 'Reading the Legendre symbol as an ordinary rational fraction',
        explanation:
          'The notation $\\left(\\frac{a}{p}\\right)$ resembles division, tempting learners to simplify it like a fraction. It is instead a quadratic-status indicator taking $+1$ when $a$ is a nonzero square mod $p$, $-1$ when it is not, and $0$ when $p$ divides $a$.',
      },
      {
        title: 'Forgetting the sign flip in Quadratic Reciprocity when p = q = 3 (mod 4)',
        explanation:
          'Legendre symbols $\\left(\\frac{p}{q}\\right)$ and $\\left(\\frac{q}{p}\\right)$ match whenever at least one of the odd primes is congruent to $1 \\pmod{4}$, so students drop the minus sign out of habit. Only when both $p$ and $q$ are congruent to $3 \\pmod{4}$ do the two symbols carry opposite signs.',
      },
    ],
    faqs: [
      {
        question: 'Does Elementary Number Theory require Abstract Algebra beforehand?',
        answer:
          'No. A proof-writing foundation such as Foundations of Proof, Logic & Set Theory is enough to start, and Elementary Number Theory actually provides concrete examples of cyclic groups, rings, and units that make Abstract Algebra easier later.',
      },
      {
        question:
          'Why is this subject called "Elementary" Number Theory if the proofs can be challenging?',
        answer:
          'In mathematics, "elementary" means the proofs avoid complex analysis and advanced algebraic geometry, not that the theorems are easy. Results like Quadratic Reciprocity and Pell equation require genuine creative proof work using integer methods alone.',
      },
      {
        question: 'How does Elementary Number Theory connect to modern RSA cryptography?',
        answer:
          'RSA relies directly on Euler totient function $\\varphi(pq)$, modular inverses from the extended Euclidean algorithm, and Euler theorem for modular exponentiation. Its security rests on the gap between fast prime multiplication and slow integer factorization.',
      },
      {
        question: 'What comes after Elementary Number Theory in the math curriculum?',
        answer:
          'Students can branch into Analytic Number Theory (using Complex Analysis and the Riemann zeta function to study prime distribution) or Algebraic Number Theory (extending unique factorization to ideals in number fields).',
      },
    ],
  },

  'discrete-math-combinatorics': {
    courseSlug: 'discrete-math-combinatorics',
    updatedAt: '2026-12-21',
    seoTitle: 'Discrete Math & Combinatorics Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Discrete Math and Combinatorics syllabus covering bijections, Catalan numbers, generating functions, recurrences, Ramsey, and Polya.',
    excerpt:
      'Undergraduate combinatorics turns ad hoc counting into systematic algebraic and structural machinery for discrete objects. This syllabus covers bijective proofs, Stirling and Catalan families, formal generating functions, extremal theorems like Ramsey and Dilworth, and symmetry counting via Burnside Lemma.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Enumerative combinatorics, bijections, and classical families',
        description:
          'Count discrete structures via bijective correspondences and organize placements across Stirling numbers of both kinds, Catalan numbers, and integer partitions.',
      },
      {
        unitNumber: 2,
        title: 'Inclusion-Exclusion, derangements, and generating functions',
        description:
          'Apply alternating Inclusion-Exclusion sums to derangements and pack discrete sequences into ordinary and exponential generating functions to automate counting algebraically.',
      },
      {
        unitNumber: 3,
        title: 'Linear recurrences and matrix methods',
        description:
          'Solve homogeneous and non-homogeneous recurrence relations through characteristic polynomials, partial-fraction generating function inversions, and matrix exponentiation.',
      },
      {
        unitNumber: 4,
        title: 'Extremal combinatorics, posets, and Ramsey theory',
        description:
          'Prove structural guarantees in large finite systems using the generalized Pigeonhole Principle, Dilworth Theorem on partially ordered sets, and bounds on Ramsey numbers $R(k, \\ell)$.',
      },
      {
        unitNumber: 5,
        title: 'Symmetry counting with Burnside Lemma and Polya enumeration',
        description:
          'Count distinct colorings of necklaces, graphs, and polyhedra up to rotation and reflection using group actions, Burnside Lemma, and Polya cycle-index polynomials.',
      },
    ],
    milestones: [
      'Constructs bijective proofs linking Catalan structures, set partitions, and integer partitions.',
      'Chooses between ordinary and exponential generating functions to solve recurrences and extract exact sequence coefficients.',
      'Applies Dilworth Theorem and Ramsey arguments to guarantee ordered chains or monochromatic substructures.',
      'Computes non-equivalent colorings under rotational and reflective symmetries via Burnside Lemma and Polya enumeration.',
    ],
    misconceptions: [
      {
        title: 'Mixing up labeled and unlabeled counting models',
        explanation:
          'Treating distinguishable objects in distinguishable boxes with the same formula as identical objects causes off-by-factorial errors. Checking all four labeled/unlabeled combinations (the Twelvefold Way) prevents mismatches before writing a formula.',
      },
      {
        title: 'Treating a generating function as an analytic calculus function that must converge',
        explanation:
          'Students sometimes worry when a power series like $\\sum n!\\,x^n$ diverges for every nonzero real $x$. In combinatorics, a generating function is a formal algebraic carrier whose variable $x$ only tracks sequence positions.',
      },
      {
        title: 'Using ordinary generating functions where exponential generating functions belong',
        explanation:
          'Ordinary generating functions combine unlabeled pieces cleanly, while labeled arrangements require dividing by $n!$ so products automatically generate binomial relabeling factors.',
      },
      {
        title: 'Assuming derangements equal (n - 1)! by simple cyclic reasoning',
        explanation:
          'For $n = 3$, $(3 - 1)! = 2$ happens to match the derangement count, hiding the error. At $n = 4$, there are 9 derangements rather than 6 because products of disjoint 2-cycles also move every element.',
      },
    ],
    faqs: [
      {
        question:
          'How does undergraduate Discrete Math & Combinatorics differ from high school Discrete Math?',
        answer:
          'High school Discrete Math introduces basic permutations, combinations, truth tables, and introductory induction. This Stage 5 course advances into formal generating functions, Stirling and Catalan families, Ramsey theory, Dilworth Theorem, and Polya symmetry counting.',
      },
      {
        question: 'Why are generating functions so central to undergraduate Combinatorics?',
        answer:
          'Generating functions convert tricky counting rules and recurrences into routine algebra on formal power series. Multiplying series corresponds to combining independent structures, letting partial fractions or binomial expansions read off closed formulas directly.',
      },
      {
        question:
          'Do I need Abstract Algebra before learning Burnside Lemma and Polya enumeration?',
        answer:
          'Full Abstract Algebra is helpful though not required. The small permutation groups of rotations and reflections used in Unit 5 are concrete enough to develop directly from Linear Algebra and proof foundations.',
      },
      {
        question: 'How is Combinatorics useful for computer science and algorithm analysis?',
        answer:
          'Recurrence relations, generating functions, Catalan trees, and extremal bounds directly govern runtime analysis, randomized algorithms, hash collisions, and data structure enumeration.',
      },
    ],
  },

  'numerical-analysis': {
    courseSlug: 'numerical-analysis',
    updatedAt: '2026-12-21',
    seoTitle: 'Numerical Analysis & Computing Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Numerical Analysis syllabus covering IEEE 754 floating point, Newton root finding, LU and QR solvers, Chebyshev nodes, and RK4 ODEs.',
    excerpt:
      'Exact symbolic formulas rarely exist for real scientific and engineering problems, and naive computer arithmetic can magnify small rounding errors catastrophically. This syllabus builds rigorous approximation algorithms with controlled error bounds across root finding, numerical linear algebra, interpolation, quadrature, and ODE solvers.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Floating-point arithmetic, conditioning, and stability',
        description:
          'Analyze IEEE 754 floating-point representation, machine epsilon, catastrophic cancellation, truncation versus roundoff error, problem condition numbers, and algorithmic backward stability.',
      },
      {
        unitNumber: 2,
        title: 'Nonlinear root finding and convergence rates',
        description:
          'Compare Bisection, Fixed-Point Iteration, Newton-Raphson, and the Secant method by proving linear, superlinear, and quadratic convergence orders and identifying failure modes.',
      },
      {
        unitNumber: 3,
        title: 'Numerical linear algebra and iterative solvers',
        description:
          'Solve large linear systems stably via LU factorization with partial pivoting, Cholesky decomposition, Householder QR factorization, and iterative methods including Jacobi, Gauss-Seidel, and GMRES.',
      },
      {
        unitNumber: 4,
        title: 'Polynomial interpolation, Chebyshev nodes, and splines',
        description:
          'Construct Lagrange and Newton interpolants, diagnose Runge edge oscillations on equispaced grids, and tame error using Chebyshev nodes and piecewise cubic splines.',
      },
      {
        unitNumber: 5,
        title: 'Numerical integration and Gaussian quadrature',
        description:
          'Derive error bounds for composite trapezoidal and Simpson Newton-Cotes rules and achieve maximal polynomial exactness with orthogonal-polynomial Gaussian quadrature.',
      },
      {
        unitNumber: 6,
        title: 'Numerical ODE solvers and stiffness stability',
        description:
          'Implement explicit Euler, fourth-order Runge-Kutta (RK4), and Adams-Bashforth multistep methods, and analyze absolute stability regions to handle stiff differential equations.',
      },
    ],
    milestones: [
      'Separates intrinsic problem ill-conditioning from algorithmic instability and avoids floating-point catastrophic cancellation.',
      'Proves quadratic convergence for Newton-Raphson and selects safeguarded root finders when derivatives are unavailable or zero.',
      'Factors linear systems stably using partial-pivoting LU, Cholesky, and Householder QR decompositions.',
      'Diagnoses Runge phenomenon, applies Gaussian quadrature, and determines step-size stability regions for explicit and stiff ODE solvers.',
    ],
    misconceptions: [
      {
        title: 'Confusing an ill-conditioned problem with an unstable algorithm',
        explanation:
          'Conditioning measures how sensitive the true mathematical answer is to tiny input perturbations, regardless of code. Even a perfectly backward-stable algorithm cannot produce high relative accuracy on an ill-conditioned matrix without extra precision.',
      },
      {
        title:
          'Assuming higher-degree equispaced polynomial interpolation always improves accuracy',
        explanation:
          'Adding evenly spaced points on Runge function $f(x) = \\frac{1}{1 + 25x^2}$ makes the polynomial oscillate wildly near the interval endpoints. Switching to clustered Chebyshev nodes or piecewise cubic splines eliminates the blowup.',
      },
      {
        title: 'Expecting a higher convergence order to always finish fastest',
        explanation:
          'Newton-Raphson converges quadratically near a simple root, yet each step requires evaluating a derivative and can diverge from a poor starting guess. Bisection converges linearly yet needs no derivative and is guaranteed to bracket the root.',
      },
      {
        title: 'Subtracting nearly equal floating-point numbers without reformulating',
        explanation:
          'In finite precision, subtracting two nearly identical numbers cancels leading significant digits and leaves mostly rounding noise behind. Rewriting expressions algebraically, such as rationalizing the quadratic formula, preserves accuracy.',
      },
    ],
    faqs: [
      {
        question: 'Do I need programming skills alongside math to study Numerical Analysis?',
        answer:
          'Basic comfort writing loops, arrays, and functions in Python, Julia, MATLAB, or C++ helps you observe roundoff, pivoting, and step-size stability firsthand. The mathematical proofs and error bounds themselves rely on Linear Algebra, Multivariable Calculus, and ODEs.',
      },
      {
        question:
          'Why does Numerical Linear Algebra warn against computing matrix inverses explicitly?',
        answer:
          'Computing $A^{-1}$ explicitly costs more floating-point operations and introduces larger rounding errors than solving $A\\mathbf{x} = \\mathbf{b}$ directly with LU or QR factorization. In scientific computing, matrix inverses appear in proofs while factorizations run in code.',
      },
      {
        question: 'What makes a differential equation "stiff" in Numerical Analysis?',
        answer:
          'A stiff system contains modes decaying at vastly different time scales. Even after the fast transient disappears, explicit methods like Euler or RK4 are forced to take tiny time steps to remain stable, making implicit solvers far more efficient.',
      },
      {
        question:
          'Why do Chebyshev nodes outperform evenly spaced points for polynomial interpolation?',
        answer:
          'Chebyshev nodes cluster quadratically near the interval endpoints, minimizing the maximum size of the interpolation error polynomial across $[-1, 1]$. That clustering suppresses the endpoint amplification that causes Runge phenomenon.',
      },
    ],
  },

  'graph-theory': {
    courseSlug: 'graph-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Graph Theory (Undergraduate): Open Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Graph Theory syllabus covering trees, Menger connectivity, Eulerian and Hamiltonian tours, Hall matching, planarity, and coloring.',
    excerpt:
      'Graph theory studies networks of vertices and edges, turning scheduling, routing, map coloring, and pairing problems into clean structural theorems. This syllabus builds from degrees and trees through connectivity, bipartite matchings, planar duality, and chromatic theory.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Graph structure, degrees, isomorphism, and trees',
        description:
          'Apply the Handshaking Lemma, test graph isomorphism with invariants, and prove equivalent characterizations of trees, spanning trees, and bipartite graphs.',
      },
      {
        unitNumber: 2,
        title: 'Connectivity, cuts, blocks, and Menger Theorem',
        description:
          'Measure vertex and edge connectivity, decompose graphs into bridges and 2-connected blocks, and connect minimum cut sizes to maximum internally disjoint paths via Menger Theorem.',
      },
      {
        unitNumber: 3,
        title: 'Eulerian circuits and Hamiltonian cycles',
        description:
          'Characterize edge-traversing Eulerian tours exactly by vertex degree parity, then prove sufficient degree conditions for vertex-visiting Hamiltonian cycles via Dirac and Ore Theorems.',
      },
      {
        unitNumber: 4,
        title: 'Matchings, Hall Marriage Theorem, and Tutte 1-factors',
        description:
          'Augment alternating paths to find maximum matchings, prove Hall necessary and sufficient condition for bipartite matchings, and extend perfect-matching criteria to general graphs via Tutte Theorem.',
      },
      {
        unitNumber: 5,
        title: 'Planar graphs, Euler formula, and Kuratowski Theorem',
        description:
          'Prove Euler formula $V - E + F = 2$ for connected planar drawings, bound planar edge density, and characterize planarity through $K_5$ and $K_{3,3}$ subdivisions and Wagner minors.',
      },
      {
        unitNumber: 6,
        title: 'Vertex coloring, chromatic numbers, and polynomials',
        description:
          'Bound chromatic numbers with greedy algorithms and Brooks Theorem, explore the Five and Four Color Theorems for planar maps, and count proper colorings with chromatic polynomials.',
      },
    ],
    milestones: [
      'Proves structural tree, bipartite, and connectivity theorems using induction, extremal paths, and Menger Theorem.',
      'Distinguishes Eulerian and Hamiltonian existence criteria and constructs counterexamples cleanly.',
      'Applies Hall Marriage Theorem and augmenting paths to solve bipartite matching and covering problems.',
      'Proves non-planarity using Euler formula bounds or $K_5$/$K_{3,3}$ minors and computes chromatic numbers and polynomials.',
    ],
    misconceptions: [
      {
        title: 'Conflating Eulerian tours with Hamiltonian cycles',
        explanation:
          'Visiting every edge once (Eulerian) has a simple degree-parity test, whereas visiting every vertex once (Hamiltonian) is far harder and independent of edge traversal. A bowtie made of two triangles sharing one vertex is Eulerian yet cannot be Hamiltonian.',
      },
      {
        title: 'Applying Euler formula V - E + F = 2 to disconnected planar graphs',
        explanation:
          'For a graph with $k$ connected components, the outer face wraps around all components at once, changing the identity to $V - E + F = 1 + k$. Checking connectedness first prevents off-by-one face counts.',
      },
      {
        title: 'Missing odd cycles when testing whether a graph is bipartite',
        explanation:
          'A graph is bipartite precisely when it contains no odd-length cycle, not merely when it has no triangles. A 5-cycle has no triangles yet still fails any 2-coloring attempt.',
      },
      {
        title: 'Treating a graph drawing with crossing edges as non-planar',
        explanation:
          'Planarity asks whether some crossing-free drawing exists, not whether the given diagram avoids crossings. $K_4$ is routinely drawn with an X in the middle, yet moving one edge outside produces a valid planar embedding.',
      },
    ],
    faqs: [
      {
        question: 'How hard is undergraduate Graph Theory for someone new to proof-based math?',
        answer:
          'Graph Theory is one of the most approachable proof courses because drawings and small examples let you test conjectures immediately. Strong induction, contradiction, and extremal-path arguments from Foundations of Proof are the main tools needed.',
      },
      {
        question: 'How is pure Graph Theory different from graph algorithms in Computer Science?',
        answer:
          'Computer science courses focus on data structures and runtime complexity for shortest paths or network flows. Pure Graph Theory focuses on structural characterizations and proofs, such as Menger Theorem, Hall Theorem, Kuratowski Theorem, and Brooks Theorem.',
      },
      {
        question: 'Why are K5 and K3,3 the only obstructions to graph planarity?',
        answer:
          'Kuratowski and Wagner Theorems prove that every non-planar graph contains a stretched copy (subdivision) or edge-contracted minor of either the 5-vertex complete graph $K_5$ or the 3-by-3 utility graph $K_{3,3}$. No other hidden obstruction exists.',
      },
      {
        question:
          'Why is finding a Hamiltonian cycle so much harder than finding an Eulerian circuit?',
        answer:
          'Eulerian circuits depend on a local condition you can check at each vertex independently: every vertex has even degree. Hamiltonian cycles depend on global structure across the entire graph, with no known quick necessary-and-sufficient local test.',
      },
    ],
  },

  'probability-mathematical-statistics': {
    courseSlug: 'probability-mathematical-statistics',
    updatedAt: '2026-12-21',
    seoTitle: 'Probability & Mathematical Statistics Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Probability and Mathematical Statistics syllabus covering axioms, random vectors, limit theorems, MLE, UMP tests, linear models, and Bayes.',
    excerpt:
      'Probability theory and mathematical statistics ground data modeling and inference in multivariable calculus and linear algebra rather than black-box software formulas. This syllabus progresses from Kolmogorov axioms and limit theorems through Maximum Likelihood Estimation, Neyman-Pearson testing, matrix regression, and Bayesian posteriors.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Probability spaces, conditioning, and Bayes Theorem',
        description:
          'Formulate sample spaces, $\\sigma$-algebras, and Kolmogorov axioms, then analyze conditional probability, independence, total probability, and Bayesian updating.',
      },
      {
        unitNumber: 2,
        title: 'Random variables, joint distributions, and Jacobians',
        description:
          'Work with CDFs, PMFs, PDFs, canonical parametric families (including Multivariate Normal), marginal and conditional densities, and random-vector transformations via Jacobians.',
      },
      {
        unitNumber: 3,
        title: 'Expectation, covariance matrices, and generating functions',
        description:
          'Compute moments, conditional expectation, variance-covariance matrices, Moment Generating Functions (MGFs), and characteristic functions to identify distribution sums cleanly.',
      },
      {
        unitNumber: 4,
        title: 'Laws of Large Numbers, CLT, and convergence modes',
        description:
          'Distinguish convergence in probability, almost sure convergence, and convergence in distribution while proving the Weak and Strong Laws of Large Numbers and the Lindeberg-Levy Central Limit Theorem.',
      },
      {
        unitNumber: 5,
        title: 'Point estimation, MLE, Fisher information, and intervals',
        description:
          'Construct estimators via Method of Moments and Maximum Likelihood, evaluate variance efficiency with Fisher information and the Cramer-Rao Lower Bound, and build confidence intervals from $t$, $\\chi^2$, and $F$ distributions.',
      },
      {
        unitNumber: 6,
        title: 'Sufficiency and statistical hypothesis testing',
        description:
          'Factor sufficient statistics with Neyman-Factorization, improve estimators via Rao-Blackwell, and derive optimal tests using the Neyman-Pearson Lemma, UMP tests, and Likelihood Ratio Tests.',
      },
      {
        unitNumber: 7,
        title: 'Linear models, multiple regression, and Bayesian inference',
        description:
          'Derive matrix Ordinary Least Squares and the Gauss-Markov Theorem alongside ANOVA $F$-tests, then compute conjugate Bayesian posteriors, credible intervals, and MAP versus MLE comparisons.',
      },
    ],
    milestones: [
      'Derives transformed densities of random vectors using multivariable Jacobians and covariance matrices.',
      'Separates convergence in probability, almost sure convergence, and convergence in distribution in limit-theorem arguments.',
      'Computes Maximum Likelihood Estimators, checks Cramer-Rao efficiency bounds, and constructs Neyman-Pearson and Likelihood Ratio tests.',
      'Proves Gauss-Markov optimality for matrix linear regression and computes conjugate Bayesian posteriors and credible intervals.',
    ],
    misconceptions: [
      {
        title: 'Assuming zero covariance implies independence',
        explanation:
          'Covariance detects only linear association between two variables. If $X$ is uniform on $(-1, 1)$ and $Y = X^2$, their covariance is exactly 0 even though $Y$ is completely determined by $X$.',
      },
      {
        title: 'Differentiating blindly to find the MLE on a parameter-dependent support',
        explanation:
          'For a $\\operatorname{Uniform}(0, \\theta)$ sample, the derivative of the log-likelihood is $-n/\\theta$ and never equals zero. Checking the domain boundary shows the likelihood increases as $\\theta$ shrinks down to $\\max(X_i)$, which is the true MLE.',
      },
      {
        title: 'Reading convergence in distribution as pointwise convergence of values',
        explanation:
          'Convergence in distribution means the CDFs converge, not that the random numbers themselves get close. Independent fair coin flips $X_n$ all share the exact same distribution as $X$ without ever approaching $X$ on individual trials.',
      },
      {
        title: 'Confusing a 95 percent confidence interval with a Bayesian credible interval',
        explanation:
          'In frequentist inference, the true parameter is fixed and the random interval procedure covers it in 95 percent of repeated samples. A Bayesian credible interval treats the parameter itself as random conditional on the observed data and prior.',
      },
    ],
    faqs: [
      {
        question:
          'How does Probability & Mathematical Statistics differ from Introductory Statistics?',
        answer:
          'Introductory Statistics focuses on interpreting plots, simulations, $p$-values, and standard test formulas without calculus. This Stage 5 course uses Multivariable Calculus and Linear Algebra to derive distributions, Jacobians, MLEs, Neyman-Pearson tests, and matrix OLS from first principles.',
      },
      {
        question:
          'Do I need Real Analysis before starting Probability Theory & Mathematical Statistics?',
        answer:
          'Real Analysis is helpful for deeper limit-theorem proofs, though Multivariable Calculus and Linear Algebra are the essential prerequisites. Measure-theoretic probability using Lebesgue integration belongs in Stage 6 Measure-Theoretic & High-Dimensional Probability.',
      },
      {
        question: 'Why does this syllabus include both frequentist testing and Bayesian inference?',
        answer:
          'Modern statistics and machine learning use both paradigms daily. Understanding how Maximum Likelihood, Neyman-Pearson tests, and Gauss-Markov regression relate to conjugate priors and MAP estimation lets you choose the right framework for each problem.',
      },
      {
        question:
          'Where do Multivariable Calculus and Linear Algebra show up most in Mathematical Statistics?',
        answer:
          'Multiple integrals and Jacobians drive joint densities and transformations in Units 2 and 3, while matrix projections, rank, and quadratic forms power Multivariate Normal distributions, Ordinary Least Squares, and ANOVA $F$-tests in Unit 7.',
      },
    ],
  },

  'operations-research-optimization': {
    courseSlug: 'operations-research-optimization',
    updatedAt: '2026-12-21',
    seoTitle: 'Operations Research & Optimization Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Operations Research and Optimization syllabus covering Linear Programming, Simplex, duality, integer programming, flows, and KKT.',
    excerpt:
      'Optimization turns scarce resources, network bottlenecks, and engineering trade-offs into structured mathematical programs with provable optimality certificates. This syllabus connects polyhedral Linear Programming, Simplex pivoting, and duality with integer/dynamic programming, network flows, and nonlinear KKT conditions.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Linear Programming geometry and canonical forms',
        description:
          'Formulate allocation models in standard form, analyze convex polyhedra and extreme points, and prove the Fundamental Theorem of Linear Programming.',
      },
      {
        unitNumber: 2,
        title: 'The Simplex Algorithm and degeneracy',
        description:
          'Execute primal and revised Simplex pivots, initialize feasible bases with the two-phase method, detect unboundedness or infeasibility, and prevent cycling using Bland rule.',
      },
      {
        unitNumber: 3,
        title: 'Duality theory and sensitivity analysis',
        description:
          'Construct dual LPs, prove Weak and Strong Duality, verify optimality through complementary slackness, and interpret dual variables as economic shadow prices under parameter changes.',
      },
      {
        unitNumber: 4,
        title: 'Integer and dynamic programming',
        description:
          'Model discrete decisions with integer linear programs, solve them via LP relaxations, branch-and-bound, and cutting planes, and solve sequential problems using Bellman Principle of Optimality.',
      },
      {
        unitNumber: 5,
        title: 'Network optimization and Max-Flow Min-Cut',
        description:
          'Solve shortest-path (Dijkstra) and minimum spanning tree (Kruskal and Prim) problems, and prove the Max-Flow Min-Cut Theorem with Ford-Fulkerson augmenting paths.',
      },
      {
        unitNumber: 6,
        title: 'Convex sets and nonlinear KKT optimization',
        description:
          'Optimize smooth unconstrained objectives with gradient descent and Newton method, establish convexity guarantees, and solve inequality-constrained nonlinear programs via Karush-Kuhn-Tucker (KKT) conditions.',
      },
    ],
    milestones: [
      'Formulates primal and dual linear programs, executes two-phase Simplex pivots, and interprets shadow prices and sensitivity ranges.',
      'Solves discrete optimization models with branch-and-bound trees and Bellman dynamic programming recursions.',
      'Computes shortest paths, minimum spanning trees, and maximum network flows with matching minimum-cut certificates.',
      'Applies convexity tests and Karush-Kuhn-Tucker conditions to solve constrained nonlinear optimization problems.',
    ],
    misconceptions: [
      {
        title: 'Searching for a linear programming optimum strictly inside the feasible region',
        explanation:
          'Calculus students instinctively hunt for interior points where the gradient is zero. A nonzero linear objective has a constant gradient everywhere, so its maximum or minimum must occur at an extreme vertex or boundary face.',
      },
      {
        title: 'Assigning a nonzero shadow price to a constraint with leftover slack',
        explanation:
          'Complementary slackness forces the product of each dual multiplier and its primal slack to equal zero. If a resource is not fully used at the optimum, buying one more unit adds zero extra value, so its shadow price is 0.',
      },
      {
        title: 'Assuming the Simplex Algorithm always terminates without anti-cycling rules',
        explanation:
          'At degenerate vertices where multiple constraints intersect, a pivot can change the basis without improving the objective and potentially loop forever. Applying Bland lowest-index selection rule guarantees finite termination.',
      },
      {
        title: 'Rounding an LP relaxation solution to solve an integer program',
        explanation:
          'Rounding fractional coordinates to the nearest integers can violate constraints or miss the true integer optimum by a wide margin. Branch-and-bound or cutting planes are needed to preserve feasibility and optimality.',
      },
    ],
    faqs: [
      {
        question: 'What math prerequisites do I need for Operations Research & Optimization?',
        answer:
          'Linear Algebra and Multivariable Calculus are the two core prerequisites. Linear Algebra drives Simplex bases, polyhedra, and duality, while Multivariable Calculus drives gradients, Hessians, and KKT multipliers in Unit 6.',
      },
      {
        question: 'Why does duality matter so much in Linear Programming?',
        answer:
          'Every dual feasible solution bounds the primal objective immediately, and Strong Duality turns a dual solution into an airtight certificate of optimality. Economically, dual variables also reveal exact shadow prices for relaxing each constraint.',
      },
      {
        question: 'How does Operations Research connect to machine learning optimization?',
        answer:
          'Convex sets, gradient descent, Newton method, duality, and KKT conditions in Unit 6 are the exact mathematical tools behind support vector machines, regularized regression, and neural network training, leading directly into Stage 6 Graduate Optimization.',
      },
      {
        question: 'Why can network flow problems be solved without general integer programming?',
        answer:
          'Network incidence matrices are totally unimodular, which guarantees that every extreme point of the linear programming relaxation with integer capacities is automatically an integer solution.',
      },
    ],
  },

  'actuarial-mathematics': {
    courseSlug: 'actuarial-mathematics',
    updatedAt: '2026-12-21',
    seoTitle: 'Actuarial Mathematics & Life Risks Syllabus | StudyTree',
    seoDescription:
      'Free undergraduate Actuarial Mathematics syllabus covering force of interest, survival models, life insurance valuation, life annuities, and benefit reserves.',
    excerpt:
      'Actuarial mathematics combines compound-interest discounting with probability models of human survival to value long-term life insurance and pension promises. This syllabus covers stochastic present values, mortality tables, insurance and annuity pricing, loss variance, and Thiele differential equation for reserves.',
    typicalAgeRange: '18-22',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Time value of money and stochastic discounting',
        description:
          'Model continuous and discrete interest rates with force of interest $\\delta(t)$ and construct present value random variables $Z = v^T$ when payment timing is uncertain.',
      },
      {
        unitNumber: 2,
        title: 'Survival models and force of mortality',
        description:
          'Analyze future lifetime $T_x$, curtate lifetime $K_x$, survival functions $S_0(t)$, life table probabilities ${}_t p_x$ and ${}_t q_x$, and parametric laws such as Gompertz-Makeham mortality.',
      },
      {
        unitNumber: 3,
        title: 'Life insurance valuation and loss variance',
        description:
          'Price continuous and discrete whole-life, term, and endowment policies via expected present values, compute net single premiums, and quantify risk using the variance of loss variables.',
      },
      {
        unitNumber: 4,
        title: 'Continuous, immediate, and due life annuities',
        description:
          'Value contingent payment streams across continuous, annuity-immediate, and annuity-due contracts and connect annuity factors directly to insurance factors through standard actuarial identities.',
      },
      {
        unitNumber: 5,
        title: 'Benefit reserves and Thiele differential equation',
        description:
          'Compute prospective and retrospective policy reserves under the Equivalence Principle, track reserve accumulation over policy duration, and model continuous reserve dynamics with Thiele differential equation.',
      },
    ],
    milestones: [
      'Computes survival probabilities, curtate life expectancies, and forces of mortality from life tables and parametric hazard functions.',
      'Calculates expected present values and variances for continuous and discrete whole-life, term, and endowment insurance contracts.',
      'Values contingent life annuities and converts between insurance and annuity factors cleanly.',
      'Computes prospective and retrospective benefit reserves and explains policy reserve evolution via Thiele differential equation.',
    ],
    misconceptions: [
      {
        title: 'Discounting by average lifespan instead of averaging the discount factor',
        explanation:
          'Because exponential discounting $v^t = e^{-\\delta t}$ is strictly convex, Jensen Inequality guarantees $\\mathbb{E}[v^T] > v^{\\mathbb{E}[T]}$. Plugging expected lifetime into the discount factor systematically underprices life insurance.',
      },
      {
        title: 'Treating the Equivalence Principle as a guarantee against insurer loss',
        explanation:
          'Setting net premiums so $\\mathbb{E}[L] = 0$ balances expected inflows and outflows only on average. Individual policies still exhibit large positive loss variance $\\operatorname{Var}(L) > 0$, which is why pooling and risk capital are essential.',
      },
      {
        title: 'Assuming prospective and retrospective reserves measure different amounts',
        explanation:
          'Prospective reserves look forward (future benefits minus future premiums) while retrospective reserves look backward (accumulated past premiums minus past claims). Under identical net equivalence assumptions, both formulas yield the exact same reserve.',
      },
      {
        title: 'Swapping discrete curtate notation with continuous benefit notation',
        explanation:
          'Discrete policies payable at the end of the year of death and continuous policies payable at the exact moment of death differ by roughly half a year of interest. Tracking whether benefits are discrete or continuous keeps valuation factors accurate.',
      },
    ],
    faqs: [
      {
        question: 'What prerequisites should I finish before studying Actuarial Mathematics?',
        answer:
          'Complete Probability Theory & Mathematical Statistics first, which itself builds on Single-Variable Integral Calculus and Multivariable Calculus. Familiarity with compound interest from Consumer & Financial Mathematics is also helpful.',
      },
      {
        question:
          'How does this Actuarial Mathematics syllabus align with SOA exams like FAM and ALTAM?',
        answer:
          'The five units cover the core long-term life contingencies material tested on Society of Actuaries Exam FAM (Long-Term) and Exam ALTAM: survival models, life insurance and annuity valuation, net premiums, loss variance, and benefit reserves.',
      },
      {
        question:
          'Why do insurers need policy benefit reserves even when level net premiums satisfy the Equivalence Principle?',
        answer:
          'Mortality risk rises steeply with age, while level premiums collect more than expected claims in early policy years and less in later years. Benefit reserves hold those early surpluses plus interest to pay higher late-life claims.',
      },
      {
        question: 'How are life insurance factors and life annuity factors linked mathematically?',
        answer:
          'Every contingent payment stream until death is complementary to a single payment at death under compound discounting. That complementarity produces exact algebraic identities converting whole-life insurance values into life-annuity values and back.',
      },
    ],
  },
};

export default STAGE_5_SYLLABI;
