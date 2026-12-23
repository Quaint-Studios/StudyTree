/**
 * Authored Open Syllabus entries for Stage 6 (Graduate & Beyond) Mathematics courses (Part A).
 */

import type { MathCourseSyllabus } from '#lib/domain/curriculum/syllabi/types.ts';

export const STAGE_6_SYLLABI_PART_A: Readonly<Record<string, MathCourseSyllabus>> = {
  'measure-theory': {
    courseSlug: 'measure-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Measure Theory: Graduate Math Open Syllabus | StudyTree',
    seoDescription:
      'Free graduate Measure Theory syllabus covering sigma-algebras, Lebesgue integration, convergence theorems, Fubini-Tonelli, and Radon-Nikodym derivatives.',
    excerpt:
      'Measure theory replaces the brittle interval partitions of Riemann integration with a flexible framework that handles pointwise limits, rough functions, and general spaces. This syllabus develops $\\sigma$-algebras, Lebesgue measure, the core convergence theorems, product measures, and Radon-Nikodym differentiation for graduate analysis and probability.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Sigma-algebras, outer measures, and Caratheodory extension',
        description:
          'Construct Borel $\\sigma$-algebras and outer measures, then apply Caratheodory measurability and extension to turn pre-measures on algebras into countably additive measures.',
      },
      {
        unitNumber: 2,
        title: 'Lebesgue measure on R^n and non-measurable sets',
        description:
          'Establish translation invariance, inner and outer regularity, and completeness of Lebesgue measure on $\\mathbb{R}^n$, and see how the Axiom of Choice produces non-measurable Vitali sets.',
      },
      {
        unitNumber: 3,
        title: 'Measurable functions and Littlewood principles',
        description:
          'Approximate measurable functions by simple functions and connect measurability to continuity and uniform convergence through Egorov and Lusin theorems.',
      },
      {
        unitNumber: 4,
        title: 'Lebesgue integration and convergence theorems',
        description:
          'Define the Lebesgue integral from non-negative simple functions upward and master the Monotone Convergence Theorem, Fatou Lemma, and Dominated Convergence Theorem.',
      },
      {
        unitNumber: 5,
        title: 'Product measures and Fubini-Tonelli theorems',
        description:
          'Build product $\\sigma$-algebras and measures, interpret volume via Cavalieri slices, and determine when iterated integrals can be swapped using Tonelli and Fubini.',
      },
      {
        unitNumber: 6,
        title: 'Signed measures, Radon-Nikodym, and differentiation',
        description:
          'Decompose signed and complex measures via Hahn and Jordan decompositions, characterize absolute continuity through Radon-Nikodym derivatives, and prove the Lebesgue Differentiation Theorem.',
      },
    ],
    milestones: [
      'Constructs outer measures and carries out Caratheodory extension proofs from pre-measures to complete measures.',
      'Selects and applies the Monotone Convergence Theorem, Fatou Lemma, and Dominated Convergence Theorem while verifying non-negativity or integrable dominating envelopes.',
      'Evaluates iterated integrals rigorously using Fubini-Tonelli and constructs explicit counterexamples when absolute integrability or $\\sigma$-finiteness fails.',
      'Decomposes signed measures via Hahn-Jordan and Lebesgue decompositions and computes explicit Radon-Nikodym derivatives.',
    ],
    misconceptions: [
      {
        title: 'Treating Fatou Lemma as an equality rather than an inequality',
        explanation:
          'Mass can escape to infinity or concentrate onto a shrinking set in the limit, so the integral of $\\liminf f_n$ can be strictly smaller than $\\liminf$ of the integrals of $f_n$. For $f_n(x) = n$ on $(0, 1/n)$ and 0 elsewhere, the pointwise limit is 0 everywhere while every integral equals 1, giving $0 < 1$.',
      },
      {
        title: 'Assuming every improper Riemann integrable function is Lebesgue integrable',
        explanation:
          'Lebesgue integrability requires the absolute value $|f|$ to have finite integral, so conditional cancellation does not rescue an unbounded tail. On $[0, \\infty)$, $\\sin(x)/x$ has a convergent improper Riemann integral yet fails to be Lebesgue integrable because the integral of $|\\sin(x)/x|$ diverges.',
      },
      {
        title: 'Swapping iterated integrals without checking Tonelli or Fubini hypotheses',
        explanation:
          'Exchanging the order of integration requires either non-negativity on $\\sigma$-finite spaces (Tonelli) or finite integral of $|f|$ over the product space (Fubini). Without absolute integrability or $\\sigma$-finiteness, the two iterated integrals can both exist and produce completely different numbers.',
      },
      {
        title: 'Thinking measurable functions have no structural regularity',
        explanation:
          'Although measurable functions can fail to be continuous at every point (like the Dirichlet indicator of the rationals), Lusin Theorem shows that on finite-measure domains every measurable function agrees with a continuous function outside a set of arbitrarily small measure.',
      },
    ],
    faqs: [
      {
        question:
          'Why does graduate measure theory replace the Riemann integral with the Lebesgue integral?',
        answer:
          'The Riemann integral behaves poorly under pointwise limits: a bounded sequence of Riemann integrable functions can converge pointwise to a function that is not Riemann integrable, and the space of Riemann integrable functions is not complete under the $L^1$ norm. Lebesgue integration partitions the range rather than the domain, yielding complete $L^p$ spaces and powerful limit theorems such as Dominated Convergence.',
      },
      {
        question:
          'How do you decide between Fatou Lemma, Monotone Convergence, and Dominated Convergence?',
        answer:
          'Check monotonicity and signs first: if $0 \\le f_n$ increases pointwise to $f$, Monotone Convergence gives exact equality with no dominating bound needed. If $f_n \\ge 0$ without monotonicity, Fatou Lemma gives a one-sided lower bound; if $f_n$ changes sign or oscillates, Dominated Convergence requires a single integrable function $g$ with $|f_n| \\le g$ almost everywhere.',
      },
      {
        question:
          'Why is sigma-finiteness required in the Fubini-Tonelli and Radon-Nikodym theorems?',
        answer:
          'Without $\\sigma$-finiteness, a measure can assign infinite mass to every nonempty set of a large space in ways that break countable decompositions. For example, pairing Lebesgue measure with counting measure on $[0, 1] \\times [0, 1]$ gives different iterated integrals for the diagonal indicator, and counting measure lacks a Radon-Nikodym density with respect to Lebesgue measure.',
      },
      {
        question:
          'What background in real analysis and topology is needed before studying measure theory?',
        answer:
          'Comfort with $\\varepsilon$-$\\delta$ proofs, uniform convergence, completeness of $\\mathbb{R}$, and basic point-set topology (open and closed sets, compactness, and countable unions) is essential. Those foundations support Borel sets, regularity approximations, and the limiting arguments inside Egorov and Lusin theorems.',
      },
    ],
  },
  'functional-analysis': {
    courseSlug: 'functional-analysis',
    updatedAt: '2026-12-21',
    seoTitle: 'Functional Analysis & Operator Algebras Syllabus | StudyTree',
    seoDescription:
      'Free graduate Functional Analysis syllabus covering Banach and Hilbert spaces, Hahn-Banach, weak-* compactness, spectral theory, and C*-algebras.',
    excerpt:
      'Functional analysis extends linear algebra and topology to infinite-dimensional function spaces where completeness, duality, and compactness behave differently from $\\mathbb{R}^n$. This syllabus builds from Banach and Hilbert spaces through the Big Four theorems, weak topologies, spectral decompositions of operators, and operator algebras.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Normed, Banach, Hilbert, and L^p spaces',
        description:
          'Study completeness, quotient norms, inner product geometry, orthogonal projections, Riesz representation in Hilbert spaces, and duality among $L^p$ spaces for $1 \\le p \\le \\infty$.',
      },
      {
        unitNumber: 2,
        title: 'Hahn-Banach, Open Mapping, Closed Graph, and Uniform Boundedness',
        description:
          'Master the four foundational theorems of Banach space theory via Zorn Lemma and the Baire Category Theorem, and apply them to extension, continuity, and boundedness problems.',
      },
      {
        unitNumber: 3,
        title: 'Weak topologies, Banach-Alaoglu, and reflexivity',
        description:
          'Compare norm, weak, and weak-$*$ topologies on Banach spaces and duals, prove weak-$*$ compactness of the closed dual unit ball, and characterize reflexive spaces.',
      },
      {
        unitNumber: 4,
        title: 'Bounded linear operators, compact operators, and Fredholm theory',
        description:
          'Analyze Banach space adjoints, spectral radii, compact operator approximation, and the Fredholm Alternative for equations of the form $(I - K)x = y$.',
      },
      {
        unitNumber: 5,
        title: 'Spectral theory of bounded and unbounded self-adjoint operators',
        description:
          'Develop continuous functional calculus, projection-valued spectral measures, closed unbounded operator domains, and the Spectral Theorem for self-adjoint operators.',
      },
      {
        unitNumber: 6,
        title: 'C*-algebras and von Neumann algebras',
        description:
          "Investigate commutative and noncommutative $C^*$-algebras through the Gelfand-Naimark theorems, and study weak operator closures via the von Neumann double commutant theorem $M = M''$.",
      },
    ],
    milestones: [
      'Applies Hahn-Banach, Open Mapping, Closed Graph, and Uniform Boundedness accurately and identifies where completeness cannot be dropped.',
      'Distinguishes norm, weak, and weak-$*$ convergence in concrete sequence and $L^p$ spaces and uses Banach-Alaoglu to extract convergent subsequences.',
      'Classifies bounded, compact, Fredholm, symmetric, and self-adjoint operators and computes their point, continuous, and residual spectra.',
      'Uses continuous functional calculus, spectral measures, and Gelfand transforms to analyze self-adjoint operators and commutative $C^*$-algebras.',
    ],
    misconceptions: [
      {
        title: 'Assuming the closed unit ball is compact in infinite-dimensional Banach spaces',
        explanation:
          'Heine-Borel fails in norm topology outside finite dimensions. In $\\ell^2$, the standard orthonormal basis vectors $e_n$ all have norm 1 yet stay at distance $\\sqrt{2}$ from one another, leaving no convergent subsequence; Riesz Lemma shows unit-ball compactness characterizes finite-dimensional spaces.',
      },
      {
        title: 'Equating symmetric unbounded operators with self-adjoint operators',
        explanation:
          'Checking $\\langle Tx, y \\rangle = \\langle x, Ty \\rangle$ on the domain $D(T)$ only proves symmetry, not self-adjointness. Self-adjointness also requires exact domain equality $D(T) = D(T^*)$, and boundary conditions on differential operators such as $-i\\,\\frac{d}{dx}$ on an interval determine whether a symmetric operator admits self-adjoint extensions.',
      },
      {
        title: 'Confusing weak compactness in X with weak-* compactness in X*',
        explanation:
          'Banach-Alaoglu guarantees compactness of the closed unit ball specifically in the weak-$*$ topology on the dual space $X^*$, not in the weak topology on $X$ itself. The closed unit ball of $X$ is weakly compact if and only if $X$ is reflexive, which fails for $L^1$ and $C([0, 1])$.',
      },
      {
        title: 'Assuming weak convergence implies norm convergence',
        explanation:
          'A sequence can converge weakly to 0 while maintaining norm 1, such as $\\sin(nx)$ in $L^2([0, 2\\pi])$ or the basis vectors $e_n$ in $\\ell^2$. Weak convergence only forces $\\liminf \\|x_n\\| \\ge \\|x\\|$, and extra compactness or norm-convergence hypotheses are required to upgrade to strong convergence.',
      },
    ],
    faqs: [
      {
        question: 'Why does functional analysis rely so heavily on the Baire Category Theorem?',
        answer:
          'Completeness is what separates Banach spaces from arbitrary normed spaces, and the Baire Category Theorem translates metric completeness into structural consequences. Open Mapping, Closed Graph, and Uniform Boundedness all fail in incomplete normed spaces, where Baire Category cannot rule out thin decompositions of the space.',
      },
      {
        question:
          'What is the practical difference between weak convergence and weak-* convergence?',
        answer:
          'Weak convergence lives in a Banach space $X$ and tests $x_n$ against every continuous linear functional in $X^*$. Weak-$*$ convergence lives in the dual space $X^*$ and tests functionals $f_n$ only against evaluation at points of $X$, making it coarser than the weak topology on $X^*$ whenever $X$ is non-reflexive.',
      },
      {
        question: 'Why do differential operators in functional analysis need explicit domains?',
        answer:
          'By the Hellinger-Toeplitz Theorem, an everywhere-defined symmetric operator on a Hilbert space must be bounded. Since differentiation and Laplacian operators are unbounded, they can only be defined on dense subspaces such as Sobolev domains, and changing boundary conditions changes both the adjoint domain and the spectrum.',
      },
      {
        question:
          'How do C*-algebras and von Neumann algebras connect to operator theory and physics?',
        answer:
          'A $C^*$-algebra is a norm-closed self-adjoint subalgebra of bounded operators on a Hilbert space, generalizing continuous functions on compact Hausdorff spaces. Von Neumann algebras are closed in the weaker strong or weak operator topologies, so they contain abundant spectral projections and model measurable observables and quantum statistical systems.',
      },
    ],
  },
  'harmonic-analysis': {
    courseSlug: 'harmonic-analysis',
    updatedAt: '2026-12-21',
    seoTitle: 'Harmonic Analysis: Graduate Math Open Syllabus | StudyTree',
    seoDescription:
      'Free graduate Harmonic Analysis syllabus covering Fourier transforms, tempered distributions, maximal functions, Calderon-Zygmund operators, and BMO.',
    excerpt:
      'Harmonic analysis decomposes functions and operators across spatial scales and frequency bands to establish sharp $L^p$ estimates where pointwise methods break down. This syllabus spans the Euclidean Fourier transform, tempered distributions, interpolation, Calderon-Zygmund singular integrals, Littlewood-Paley theory, and Hardy/BMO duality.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Fourier transform on L^1, L^2, and Schwartz space',
        description:
          'Establish the Riemann-Lebesgue Lemma, convolution identities, Fourier inversion on Schwartz space $\\mathcal{S}(\\mathbb{R}^n)$, and Plancherel isometry on $L^2(\\mathbb{R}^n)$.',
      },
      {
        unitNumber: 2,
        title: 'Tempered distributions and operator interpolation',
        description:
          "Extend the Fourier transform to tempered distributions $\\mathcal{S}'(\\mathbb{R}^n)$ and bridge endpoint bounds via the Riesz-Thorin and Marcinkiewicz interpolation theorems.",
      },
      {
        unitNumber: 3,
        title: 'Hardy-Littlewood maximal function and covering lemmas',
        description:
          'Apply Vitali covering arguments to prove weak-type $(1, 1)$ and strong $L^p$ bounds ($p > 1$) for the maximal operator, recovering Lebesgue differentiation.',
      },
      {
        unitNumber: 4,
        title: 'Calderon-Zygmund singular integrals, Hilbert, and Riesz transforms',
        description:
          'Perform the Calderon-Zygmund decomposition to prove weak-type $(1, 1)$ and $L^p$ boundedness ($1 < p < \\infty$) for singular integral kernels with cancellation.',
      },
      {
        unitNumber: 5,
        title: 'Littlewood-Paley theory and Fourier multipliers',
        description:
          'Decompose functions into dyadic frequency shells, establish square-function equivalences on $L^p$, and prove Hormander-Mikhlin multiplier criteria.',
      },
      {
        unitNumber: 6,
        title: 'Hardy spaces H^p, BMO, and Fefferman-Stein duality',
        description:
          'Introduce atomic Hardy spaces $H^1(\\mathbb{R}^n)$ and Bounded Mean Oscillation (BMO) as the natural $L^1$ and $L^\\infty$ replacements for singular integrals, culminating in $(H^1)^* = \\operatorname{BMO}$.',
      },
    ],
    milestones: [
      "Computes distributional Fourier transforms in $\\mathcal{S}'(\\mathbb{R}^n)$ and derives $L^p$ operator bounds using Riesz-Thorin and Marcinkiewicz interpolation.",
      'Proves weak-type $(1, 1)$ estimates for the Hardy-Littlewood maximal operator and Calderon-Zygmund kernels via covering lemmas and good-bad decompositions.',
      'Applies Littlewood-Paley dyadic projections and Hormander-Mikhlin symbol bounds to verify $L^p$ boundedness of Fourier multipliers.',
      'Computes BMO seminorms, verifies cancellation on atomic $H^1$ building blocks, and explains why $H^1$ and BMO replace $L^1$ and $L^\\infty$ at endpoints.',
    ],
    misconceptions: [
      {
        title: 'Evaluating singular integrals without Cauchy principal values',
        explanation:
          'The Hilbert transform kernel $1/(\\pi x)$ is not Lebesgue integrable near 0, so a naive integral diverges even for smooth compactly supported functions. Existence depends on symmetric cancellation through the principal value limit as $\\varepsilon \\to 0$ of the integral over $|y| > \\varepsilon$.',
      },
      {
        title: 'Assuming L^p boundedness for all 1 < p < infinity implies L^1 boundedness',
        explanation:
          'Both the Hardy-Littlewood maximal operator and the Hilbert transform fail to map $L^1$ into $L^1$. Applying the Hilbert transform to the indicator of $[0, 1]$ produces logarithmic blow-up near endpoints and $1/x$ decay at infinity, showing why weak-type $(1, 1)$ is the sharpest endpoint bound.',
      },
      {
        title: 'Believing functions in BMO must be bounded',
        explanation:
          'Bounded Mean Oscillation controls the average deviation from the local mean over every cube, not the pointwise supremum. The function $f(x) = \\ln|x|$ is unbounded near 0 and at infinity, yet its mean oscillation is uniformly bounded across all intervals, so $\\ln|x|$ lies in BMO.',
      },
      {
        title: 'Omitting zero-mean cancellation on spheres for singular integral kernels',
        explanation:
          'Size decay $|K(x)| \\le C/|x|^n$ alone is not enough to make convolution with $K$ bounded on $L^2$. Homogeneous kernels $\\Omega(x/|x|)/|x|^n$ require mean-zero cancellation over the unit sphere $S^{n-1}$ so positive and negative lobes balance near the singularity.',
      },
    ],
    faqs: [
      {
        question:
          'Why are Hardy spaces H^1 and BMO introduced at the endpoints of harmonic analysis?',
        answer:
          'Calderon-Zygmund operators such as the Hilbert and Riesz transforms are bounded on $L^p$ for $1 < p < \\infty$, but fail on both $L^1$ and $L^\\infty$. Replacing $L^1$ with the Hardy space $H^1$ (which enforces cancellation) and $L^\\infty$ with BMO restores boundedness while preserving duality: the dual of $H^1$ is BMO.',
      },
      {
        question: 'How do Riesz-Thorin and Marcinkiewicz interpolation differ in practice?',
        answer:
          'Riesz-Thorin interpolates strong-type $L^p$ bounds for linear operators using complex three-lines arguments and gives clean norm constants. Marcinkiewicz interpolation works for sublinear operators such as maximal functions and only requires weak-type endpoint estimates, making it the standard tool alongside weak-type $(1, 1)$ bounds.',
      },
      {
        question:
          'What role does Littlewood-Paley theory play in modern PDEs and harmonic analysis?',
        answer:
          'Littlewood-Paley theory slices a function into smooth dyadic frequency bands $[2^j, 2^{j+1}]$ where derivatives act roughly like multiplication by $2^j$. Because the resulting square function controls the $L^p$ norm for $1 < p < \\infty$, analysts can estimate products, commutators, and multipliers one frequency scale at a time.',
      },
      {
        question: 'Why do harmonic analysts start Fourier theory on Schwartz space S(R^n)?',
        answer:
          'Schwartz functions and all their derivatives decay faster than any polynomial, which makes the Fourier transform a continuous bijection from $\\mathcal{S}(\\mathbb{R}^n)$ onto itself that turns differentiation into polynomial multiplication. Once inversion and Plancherel hold on this dense core, density and duality extend Fourier analysis cleanly to $L^2$ and tempered distributions.',
      },
    ],
  },
  'geometric-measure-theory': {
    courseSlug: 'geometric-measure-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Geometric Measure Theory: Graduate Open Syllabus | StudyTree',
    seoDescription:
      'Free graduate Geometric Measure Theory syllabus covering Hausdorff measure, Rademacher theorem, area and coarea formulas, currents, and varifolds.',
    excerpt:
      'Geometric measure theory extends differential geometry and calculus of variations to sets and surfaces with corners, branch points, and fractal boundaries where classical smooth manifolds fail. This syllabus builds Hausdorff measure, Lipschitz calculus, rectifiable sets, integral currents, and varifolds toward modern solutions of Plateau Problem.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Hausdorff measure and Hausdorff dimension',
        description:
          'Construct $s$-dimensional Hausdorff measure $\\mathcal{H}^s$ on metric spaces, compare $\\mathcal{H}^n$ with Lebesgue measure via the isodiametric inequality, and compute fractional dimensions of self-similar sets.',
      },
      {
        unitNumber: 2,
        title: 'Lipschitz maps and Rademacher Theorem',
        description:
          'Extend Lipschitz functions via Kirszbraun and McShane theorems, prove almost-everywhere differentiability through Rademacher Theorem, and analyze approximate differentials.',
      },
      {
        unitNumber: 3,
        title: 'The area and coarea formulas',
        description:
          'Prove the area formula for integrating over Lipschitz images and the coarea formula for slicing Euclidean integrals across level sets of Lipschitz maps.',
      },
      {
        unitNumber: 4,
        title: 'Rectifiable sets, densities, and projections',
        description:
          'Characterize countably $\\mathcal{H}^k$-rectifiable sets via approximate tangent planes and density ratios, and explore how projections behave through Marstrand and Besicovitch structure theorems.',
      },
      {
        unitNumber: 5,
        title: 'Currents and Federer-Fleming compactness',
        description:
          'Formulate oriented generalized surfaces as currents dual to differential forms, define boundary and mass, and prove the Federer-Fleming Compactness Theorem for integral currents.',
      },
      {
        unitNumber: 6,
        title: 'Varifolds and Plateau Problem in arbitrary codimension',
        description:
          'Introduce unoriented integer rectifiable varifolds, first variation and stationarity, monotonicity formulas, and area-minimizing solutions to Plateau Problem.',
      },
    ],
    milestones: [
      'Computes exact Hausdorff dimensions and measures for Cantor sets, Koch curves, and lower-dimensional subsets of $\\mathbb{R}^n$.',
      'Applies Rademacher Theorem and the area and coarea formulas to transform integrals over Lipschitz graphs and level sets.',
      'Distinguishes rectifiable from purely unrectifiable sets using approximate tangent spaces and density bounds.',
      'Formulates Plateau Problem with integral currents and verifies the mass and boundary-mass bounds required by Federer-Fleming compactness.',
    ],
    misconceptions: [
      {
        title: 'Equating Hausdorff dimension with topological dimension',
        explanation:
          'Topological dimension is a homeomorphism invariant, whereas Hausdorff dimension depends on the metric and tracks scaling of covers. The Koch snowflake curve is homeomorphic to a 1-dimensional circle yet has Hausdorff dimension $\\log(4)/\\log(3)$, roughly 1.2619.',
      },
      {
        title: 'Assuming rectifiable sets must be smooth manifolds',
        explanation:
          'A countably $\\mathcal{H}^k$-rectifiable set need not be locally smooth or even connected; it only needs to be covered up to $\\mathcal{H}^k$-measure zero by countably many Lipschitz images of subsets of $\\mathbb{R}^k$. It can contain dense corners, intersections, or countable unions of flat pieces.',
      },
      {
        title: 'Forgetting the gradient factor in the coarea formula',
        explanation:
          'Integrating a function over level sets $\\{u = t\\}$ requires weighting by the coarea Jacobian $|\\nabla u|$ (or dividing by $|\\nabla u|$ when rewriting $\\mathrm{d}x$ in terms of $\\mathrm{d}\\mathcal{H}^{n-1}\\,\\mathrm{d}t$). Omitting the gradient factor mismeasures regions where level sets pack closely or spread far apart.',
      },
      {
        title: 'Assuming every closed integral current is automatically a boundary',
        explanation:
          'An integral current $T$ with boundary $\\partial T = 0$ behaves like a cycle in homology, not necessarily a boundary. Whether a cycle bounds a higher-dimensional integral current depends on the topology and homology of the ambient manifold.',
      },
    ],
    faqs: [
      {
        question:
          'Why does geometric measure theory need currents and varifolds to solve Plateau Problem?',
        answer:
          'A sequence of smooth embedded surfaces minimizing area for a fixed boundary can pinch, self-intersect, or change topological genus in the limit, leaving the class of smooth manifolds. Integral currents provide a weak compactness framework (Federer-Fleming) where an area-minimizing limit always exists, after which regularity theory studies where it is smooth.',
      },
      {
        question:
          'What is the geometric difference between the area formula and the coarea formula?',
        answer:
          'The area formula applies when mapping from a lower or equal dimension $m \\le n$, measuring how a Lipschitz map stretches $m$-dimensional area while counting multiplicity of preimages. The coarea formula applies when mapping to a lower dimension $m \\ge n$, slicing the domain into $(m - n)$-dimensional fibers $\\{f = y\\}$ weighted by the Jacobian.',
      },
      {
        question: 'When should a geometer use currents instead of varifolds, and vice versa?',
        answer:
          'Currents carry orientation and a boundary operator via duality with differential forms, making them ideal for homological area minimization with prescribed boundaries. Varifolds drop orientation, which prevents opposing sheets from canceling in limits and makes them essential for unoriented minimal surfaces and mean curvature flow.',
      },
      {
        question: 'How does Hausdorff measure H^k generalize length, area, and volume cleanly?',
        answer:
          'Lebesgue measure on $\\mathbb{R}^n$ gives measure zero to every curve or surface of strictly lower dimension. Hausdorff measure $\\mathcal{H}^s$ covers sets by balls of diameter at most $\\delta$ using $s$-th powers of radii, recovering length when $s = 1$, surface area when $s = 2$, and $n$-dimensional Lebesgue measure when $s = n$, while also measuring fractals.',
      },
    ],
  },
  'nonlinear-pdes': {
    courseSlug: 'nonlinear-pdes',
    updatedAt: '2026-12-21',
    seoTitle: 'Nonlinear PDEs & Sobolev Spaces Open Syllabus | StudyTree',
    seoDescription:
      'Free graduate Nonlinear PDEs syllabus covering Sobolev spaces, elliptic regularity, variational mountain pass methods, solitons, and shock waves.',
    excerpt:
      'Modern partial differential equations trade classical pointwise derivatives for weak formulations in Sobolev spaces, where compactness, energy estimates, and duality yield existence and regularity. This syllabus covers Sobolev embeddings, elliptic theory, variational critical-point methods, nonlinear dispersive and fluid equations, and hyperbolic conservation laws.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Sobolev spaces, embeddings, compactness, and traces',
        description:
          'Define weak derivatives and $W^{k,p}(\\Omega)$ spaces, compute critical Sobolev exponents $p^*$, prove Gagliardo-Nirenberg-Sobolev and Morrey embeddings, and establish Rellich-Kondrachov compactness and boundary trace theorems.',
      },
      {
        unitNumber: 2,
        title: 'Second-order linear elliptic PDEs and weak solutions',
        description:
          'Formulate Dirichlet and Neumann boundary problems weakly, prove existence and uniqueness via Lax-Milgram and the Fredholm Alternative, and apply weak and strong maximum principles.',
      },
      {
        unitNumber: 3,
        title: 'Elliptic regularity: De Giorgi-Nash-Moser and Schauder estimates',
        description:
          'Upgrade weak $H^1$ solutions to higher Sobolev and Holder $C^{2,\\alpha}$ regularity using difference quotients, Caccioppoli inequalities, Harnack bounds, and Schauder estimates.',
      },
      {
        unitNumber: 4,
        title: 'Calculus of variations and the Mountain Pass Theorem',
        description:
          'Find critical points of nonlinear energy functionals using weak lower semicontinuity, Euler-Lagrange equations, the Palais-Smale compactness condition, and Ambrosetti-Rabinowitz min-max geometry.',
      },
      {
        unitNumber: 5,
        title: 'Parabolic, dispersive, and fluid evolution equations',
        description:
          'Analyze nonlinear reaction-diffusion equations, dispersive solitons in Korteweg-de Vries (KdV) and nonlinear Schrodinger (NLS) equations, and Leray-Hopf weak solutions of incompressible Navier-Stokes.',
      },
      {
        unitNumber: 6,
        title: 'Hyperbolic conservation laws, shocks, and finite-time blow-up',
        description:
          'Trace crossing characteristics, enforce Rankine-Hugoniot jump conditions and Lax/Kruzhkov entropy uniqueness for shocks, and test scaling criteria for finite-time blow-up.',
      },
    ],
    milestones: [
      'Determines Sobolev embedding regimes across dimension $n$, order $k$, and exponent $p$, identifying subcritical compactness versus critical-exponent loss of compactness.',
      'Formulates linear elliptic boundary problems in $H^1$, checks Lax-Milgram coercivity, and applies energy and difference-quotient estimates to prove interior regularity.',
      'Verifies Palais-Smale compactness and geometric barrier hypotheses to prove existence of nontrivial weak solutions via the Mountain Pass Theorem.',
      'Computes Rankine-Hugoniot shock speeds, selects unique physical entropy solutions for scalar conservation laws, and analyzes blow-up scaling for nonlinear evolution PDEs.',
    ],
    misconceptions: [
      {
        title: 'Assuming Sobolev functions in W^(1,p) must be continuous or bounded',
        explanation:
          'Continuity via Morrey embedding requires $p > n$ (the spatial dimension). At the borderline $p = n = 2$, the function $u(x) = \\ln(\\ln(1 + 1/|x|))$ belongs to $W^{1,2}$ on the unit disk yet blows up to infinity at the origin.',
      },
      {
        title: 'Believing energy conservation prevents finite-time blow-up',
        explanation:
          'A conserved Hamiltonian energy can combine positive kinetic energy with negative focusing potential energy, letting both grow to infinity while their difference stays constant. In mass-critical or supercritical focusing NLS, solutions with conserved energy can still concentrate and blow up in $H^1$ in finite time.',
      },
      {
        title: 'Applying compact Rellich-Kondrachov embedding at the critical Sobolev exponent',
        explanation:
          'On a bounded smooth domain, $W^{1,p}$ embeds continuously into $L^{p^*}$ where $p^* = np/(n - p)$, but compactness holds strictly for $q < p^*$. Scaling a smooth bump function around a point preserves the $W^{1,p}$ and $L^{p^*}$ norms while converging weakly to zero, breaking compactness at $p^*$.',
      },
      {
        title: 'Conflating weak derivatives with almost-everywhere classical derivatives',
        explanation:
          'A weak derivative is defined globally through integration by parts against smooth compactly supported test functions, not just pointwise differentiation. The step function or Cantor function has a classical derivative equal to 0 almost everywhere, yet its distributional derivative includes jump or singular measures rather than 0.',
      },
    ],
    faqs: [
      {
        question:
          'Why do graduate PDE courses begin by constructing weak solutions in Sobolev spaces?',
        answer:
          'Spaces of classically differentiable functions like $C^2(\\Omega)$ are poorly suited to taking limits of minimizing sequences or Galerkin approximations. Working in reflexive Sobolev spaces such as $H^1(\\Omega)$ lets analysts extract weakly convergent limits first and then prove higher smoothness afterward through regularity theory.',
      },
      {
        question:
          'How does the boundary trace theorem resolve Dirichlet data for Sobolev functions?',
        answer:
          'Because the boundary of a domain has $n$-dimensional Lebesgue measure zero, evaluating an arbitrary $L^p$ function on the boundary is meaningless. The trace operator maps $W^{1,p}(\\Omega)$ continuously into $L^p$ on the boundary by extending the restriction map from smooth functions, giving rigorous meaning to boundary values.',
      },
      {
        question:
          'Why are weak solutions of hyperbolic conservation laws not unique without an entropy condition?',
        answer:
          'Once characteristics collide, smooth solutions break down and multiple piecewise-smooth weak solutions can satisfy the Rankine-Hugoniot jump condition, including unphysical rarefaction shocks. Entropy conditions (such as Lax or Kruzhkov criteria) select the unique physical limit obtained by adding vanishing viscosity.',
      },
      {
        question: 'When is the Mountain Pass Theorem needed instead of direct energy minimization?',
        answer:
          'Many semilinear elliptic functionals are unbounded below, so no global minimizer exists even though nontrivial solutions do. The Mountain Pass Theorem finds saddle-point critical values by looking at the minimax height across paths linking a local minimum to a lower-energy region beyond a barrier.',
      },
    ],
  },
  'graduate-complex-analysis': {
    courseSlug: 'graduate-complex-analysis',
    updatedAt: '2026-12-21',
    seoTitle: 'Graduate Complex Analysis & Riemann Surfaces | StudyTree',
    seoDescription:
      'Free graduate Complex Analysis syllabus covering Montel normal families, Riemann Mapping, harmonic functions, elliptic functions, and Riemann-Roch.',
    excerpt:
      'Graduate complex analysis moves from local power series to global geometric rigidity, conformal mapping, potential theory, and complex one-dimensional manifolds. This syllabus progresses from normal families and the Riemann Mapping Theorem through harmonic functions, Weierstrass elliptic functions, compact Riemann surfaces, and the Riemann-Roch Theorem.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Normal families, hyperbolic disk geometry, and Riemann Mapping',
        description:
          'Use Montel Theorem, the Schwarz-Pick Lemma, and the Poincare metric on the unit disk $\\mathbb{D}$ to construct biholomorphisms via the Riemann Mapping Theorem.',
      },
      {
        unitNumber: 2,
        title: 'Runge approximation, Mittag-Leffler, and Weierstrass products',
        description:
          'Approximate holomorphic functions by rational functions and polynomials, prescribe poles and zeros via Mittag-Leffler and Weierstrass Factorization, and analyze the Gamma function.',
      },
      {
        unitNumber: 3,
        title: 'Harmonic and subharmonic functions and the Dirichlet problem',
        description:
          'Apply the Poisson integral formula, Harnack inequality, and maximum principles to solve boundary-value problems on general domains via Perron subharmonic method.',
      },
      {
        unitNumber: 4,
        title: 'Analytic continuation, Picard theorems, and elliptic functions',
        description:
          'Track multi-valued functions via the Monodromy Theorem, prove Picard Little and Great Theorems, and construct doubly periodic meromorphic functions via the Weierstrass $\\wp$-function on $\\mathbb{C}/\\Lambda$.',
      },
      {
        unitNumber: 5,
        title: 'Compact Riemann surfaces, branched covers, and Riemann-Hurwitz',
        description:
          'Define holomorphic atlases, view nonconstant meromorphic functions as branched covers of $\\mathbb{P}^1(\\mathbb{C})$, compute ramification indices, and determine surface genus with the Riemann-Hurwitz formula.',
      },
      {
        unitNumber: 6,
        title: 'Divisors, Riemann-Roch, and the Uniformization Theorem',
        description:
          'Relate spaces of meromorphic functions and holomorphic 1-forms through divisors and the Riemann-Roch Theorem, and survey the Uniformization Theorem classifying simply connected Riemann surfaces.',
      },
    ],
    milestones: [
      'Proves the Riemann Mapping Theorem using Montel normality and Schwarz-Pick extremal maps, and diagnoses failure when simple connectivity or properness is dropped.',
      'Constructs canonical Weierstrass infinite products and Mittag-Leffler expansions with appropriate convergence factors for prescribed zeros and poles.',
      'Applies Perron method with barrier functions to solve the Dirichlet problem for harmonic functions on planar domains.',
      'Computes ramification indices (including points at infinity), determines genus via Riemann-Hurwitz, and calculates section dimensions $\\ell(D)$ using Riemann-Roch.',
    ],
    misconceptions: [
      {
        title: 'Applying the Riemann Mapping Theorem to the entire complex plane C',
        explanation:
          'The theorem applies only to proper simply connected open subsets of $\\mathbb{C}$. By Liouville Theorem, every holomorphic map from $\\mathbb{C}$ into the bounded unit disk $\\mathbb{D}$ is constant, so $\\mathbb{C}$ and $\\mathbb{D}$ are homeomorphic yet never conformally equivalent.',
      },
      {
        title: 'Assuming any two open annuli are conformally equivalent',
        explanation:
          'Although every open annulus $\\{r < |z| < R\\}$ is topologically identical, conformal equivalence is far more rigid than homeomorphism. Two annuli $\\{r_1 < |z| < R_1\\}$ and $\\{r_2 < |z| < R_2\\}$ are biholomorphic if and only if their radius ratios match: $R_1/r_1 = R_2/r_2$.',
      },
      {
        title: 'Forgetting ramification at infinity in Riemann-Hurwitz calculations',
        explanation:
          'When compactifying an affine curve such as $w^2 = (z - e_1)(z - e_2)(z - e_3)$ over $\\mathbb{P}^1(\\mathbb{C})$, checking only the three finite roots gives an impossible half-integer genus. Changing coordinates to $u = 1/z$ reveals a fourth branch point at infinity, yielding genus $g = 1$.',
      },
      {
        title: 'Expecting analytic continuation along every path to be single-valued',
        explanation:
          'Local power series can continue analytically around closed loops and return with a different value, as with $\\log(z)$ or $\\sqrt{z}$ around 0. Only when continuation succeeds along every path in a simply connected domain does the Monodromy Theorem guarantee a global single-valued holomorphic function.',
      },
    ],
    faqs: [
      {
        question: 'Why does Montel Theorem play such a central role in graduate complex analysis?',
        answer:
          "Montel Theorem says that a locally uniformly bounded family of holomorphic functions is normal, meaning every sequence has a locally uniformly convergent subsequence. That compactness property turns extremal problems (like maximizing $|f'(z_0)|$ in the Riemann Mapping Theorem) into existence proofs.",
      },
      {
        question:
          'How do elliptic functions on C/Lambda connect complex analysis to algebraic geometry?',
        answer:
          "A lattice $\\Lambda$ in $\\mathbb{C}$ turns the quotient $\\mathbb{C}/\\Lambda$ into a compact genus-1 Riemann surface (a complex torus). The Weierstrass $\\wp$-function and its derivative satisfy a cubic polynomial equation $(\\wp')^2 = 4\\wp^3 - g_2\\wp - g_3$, embedding the torus as a smooth projective elliptic curve.",
      },
      {
        question: 'What does the Riemann-Roch Theorem actually count on a compact Riemann surface?',
        answer:
          'Given a divisor $D$ specifying allowed pole orders and required zeros, Riemann-Roch relates the dimension $\\ell(D)$ of the space of meromorphic functions obeying $D$ to the degree of $D$, the genus $g$, and the canonical divisor $K$ via $\\ell(D) - \\ell(K - D) = \\deg(D) - g + 1$. In particular, it guarantees nonconstant meromorphic functions exist whenever $\\deg(D) \\ge g + 1$.',
      },
      {
        question:
          'What is the geometric meaning of the Uniformization Theorem for Riemann surfaces?',
        answer:
          'Uniformization shows that every simply connected Riemann surface is biholomorphic to one of exactly three models: the Riemann sphere $\\mathbb{P}^1(\\mathbb{C})$, the complex plane $\\mathbb{C}$, or the open unit disk $\\mathbb{D}$. Consequently, every compact Riemann surface of genus $g \\ge 2$ is a quotient of the hyperbolic disk and carries a metric of constant negative curvature.',
      },
    ],
  },
  'graduate-optimization': {
    courseSlug: 'graduate-optimization',
    updatedAt: '2026-12-21',
    seoTitle: 'Convex & Nonconvex Optimization Open Syllabus | StudyTree',
    seoDescription:
      'Free graduate Optimization syllabus covering Fenchel duality, Nesterov acceleration, proximal splitting, SDP, SGD, and nonconvex saddle geometry.',
    excerpt:
      'Graduate optimization connects convex geometry and functional duality with sharp oracle complexity bounds and nonconvex landscape analysis for large-scale computation. This syllabus moves from subdifferentials and Fenchel-Rockafellar duality through accelerated, proximal, conic, and stochastic methods to strict-saddle nonconvex optimization.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Convex analysis, subdifferentials, and Fenchel duality',
        description:
          'Analyze convex sets and functions on $\\mathbb{R}^n$ and Hilbert spaces using supporting hyperplanes, subdifferentials, Fenchel conjugates $f^*$, Fenchel-Rockafellar duality, and Slater/KKT optimality conditions.',
      },
      {
        unitNumber: 2,
        title: 'Smooth and nonsmooth first-order methods and acceleration',
        description:
          'Establish convergence rates and oracle lower bounds for gradient descent, subgradient methods, $L$-smooth and $\\mu$-strongly convex objectives, and Nesterov accelerated gradient descent.',
      },
      {
        unitNumber: 3,
        title: 'Proximal algorithms, operator splitting, and mirror descent',
        description:
          'Handle composite nonsmooth objectives via proximal operators, ISTA and FISTA, Douglas-Rachford splitting, ADMM, and mirror descent driven by Bregman divergences.',
      },
      {
        unitNumber: 4,
        title: 'Conic optimization, SDP, and interior-point methods',
        description:
          'Formulate second-order cone (SOCP) and semidefinite programs (SDP), analyze self-concordant log-barrier functions, and study polynomial-time path-following interior-point algorithms.',
      },
      {
        unitNumber: 5,
        title: 'Stochastic, variance-reduced, and online convex optimization',
        description:
          'Analyze noisy stochastic gradient descent (SGD), Robbins-Monro step sizes, variance reduction via SVRG and SAGA, and minimax regret bounds in online convex optimization.',
      },
      {
        unitNumber: 6,
        title: 'Nonconvex landscapes, strict saddles, and implicit bias',
        description:
          'Study second-order stationarity, perturbed gradient descent for escaping strict saddles, Polyak-Lojasiewicz (PL) global convergence, Burer-Monteiro low-rank factorization, and implicit regularization.',
      },
    ],
    milestones: [
      'Computes Fenchel conjugates, subdifferentials, and closed-form proximal operators (such as soft-thresholding and simplex or PSD projections) directly from definitions.',
      'Verifies Slater constraint qualifications and KKT conditions and matches problem structure (smooth, strongly convex, nonsmooth, composite) to optimal oracle convergence rates.',
      'Constructs Lyapunov potential arguments for Nesterov acceleration and operator-splitting schemes such as proximal gradient and ADMM.',
      'Distinguishes strict-saddle and Polyak-Lojasiewicz nonconvex landscapes from problems with spurious local minima and verifies step-size stability bounds.',
    ],
    misconceptions: [
      {
        title: 'Assuming every convex program automatically has zero duality gap',
        explanation:
          'Convexity alone only guarantees weak duality ($d^* \\le p^*$). Without a constraint qualification such as Slater condition (a strictly feasible interior point), even finite-dimensional semidefinite programs can exhibit a positive duality gap or fail to attain the dual optimum.',
      },
      {
        title: 'Expecting Nesterov accelerated gradient to decrease f(x_k) at every step',
        explanation:
          'Standard gradient descent with step size $\\le 1/L$ is strictly monotone, whereas Nesterov momentum deliberately overshoots and can temporarily raise the objective value. Its optimal $O(1/k^2)$ convergence is proved via a decreasing Lyapunov potential rather than step-by-step objective descent.',
      },
      {
        title: 'Treating nonconvexity as synonymous with bad local minima',
        explanation:
          'Many structured nonconvex problems (including matrix sensing, phase retrieval, and symmetric low-rank factorization) satisfy strict-saddle or Polyak-Lojasiewicz conditions where every local minimum is global. Perturbed first-order methods escape strict saddles in polynomial time without needing convexity.',
      },
      {
        title: 'Choosing constant step sizes that violate smoothness or stochastic noise bounds',
        explanation:
          'On an $L$-smooth objective, deterministic gradient descent diverges if the step size exceeds $2/L$. With persistent gradient noise in SGD, a fixed step size converges only to a noise neighborhood around the optimum unless step sizes diminish or variance reduction (such as SVRG) is introduced.',
      },
    ],
    faqs: [
      {
        question:
          'Why do proximal gradient methods outperform subgradient descent on composite problems?',
        answer:
          'Generic subgradient descent ignores structure and converges slowly at $O(1/\\sqrt{k})$ on nonsmooth convex objectives. When an objective splits as smooth $f(x)$ plus simple nonsmooth $g(x)$ (such as $\\ell_1$ regularization), proximal gradient exploits smoothness in $f$ while handling $g$ exactly through its proximal operator, restoring $O(1/k)$ and accelerated $O(1/k^2)$ rates.',
      },
      {
        question: 'What is the geometric role of the Fenchel conjugate f* in convex optimization?',
        answer:
          'The Fenchel conjugate $f^*(y) = \\sup_x (\\langle y, x \\rangle - f(x))$ encodes a convex function through the intercepts of all its supporting affine hyperplanes. Taking the biconjugate recovers the closed convex hull, and conjugating a primal problem converts constraints into dual variables and swaps strong convexity with Lipschitz gradient smoothness.',
      },
      {
        question: 'How does mirror descent generalize Euclidean gradient descent?',
        answer:
          'Standard gradient descent measures step proximity using squared Euclidean distance, which fits $\\ell_2$-ball geometry poorly on the probability simplex or matrix sets. Mirror descent replaces the squared Euclidean norm with a Bregman divergence generated by a mirror map (such as negative entropy), yielding dimension-favorable exponentiated gradient updates.',
      },
      {
        question:
          'What makes the Polyak-Lojasiewicz (PL) condition useful in nonconvex optimization?',
        answer:
          'The PL inequality $\\|\\nabla f(x)\\|^2 \\ge 2\\mu(f(x) - f^*)$ ensures that small gradients force the objective close to its global minimum, even when $f$ is nonconvex and its set of minimizers is non-unique. Under smoothness and PL, plain gradient descent achieves linear convergence without requiring strong convexity.',
      },
    ],
  },
  'commutative-noncommutative-algebra': {
    courseSlug: 'commutative-noncommutative-algebra',
    updatedAt: '2026-12-21',
    seoTitle: 'Graduate Algebra: Modules & Rings Open Syllabus | StudyTree',
    seoDescription:
      'Free graduate Algebra syllabus covering R-modules, tensor products, localization, Noetherian rings, Nullstellensatz, Krull dimension, and Artin-Wedderburn.',
    excerpt:
      'Graduate algebra replaces element-by-element calculations with modules, localization, prime spectra, and structural decompositions across commutative and noncommutative rings. This syllabus establishes the core algebraic machinery behind algebraic geometry, algebraic number theory, and representation theory.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'R-modules, exact sequences, tensor products, and flatness',
        description:
          'Generalize vector spaces to $R$-modules, prove the structure theorem over PIDs, construct tensor products by universal properties, and test exactness via flat modules.',
      },
      {
        unitNumber: 2,
        title: 'Localization, prime spectra Spec(R), and Zariski topology',
        description:
          'Invert multiplicative subsets $S^{-1}R$, track prime ideal correspondences under localization, and endow $\\operatorname{Spec}(R)$ with the Zariski topology.',
      },
      {
        unitNumber: 3,
        title: 'Noetherian and Artinian rings and primary decomposition',
        description:
          'Prove the Hilbert Basis Theorem, relate chain conditions in Noetherian and Artinian rings, and decompose ideals in Noetherian rings into primary components with isolated and embedded primes.',
      },
      {
        unitNumber: 4,
        title: 'Integral dependence, Noether Normalization, and Nullstellensatz',
        description:
          'Analyze integral ring extensions through Going-Up and Going-Down theorems, prove Noether Normalization, and establish Hilbert Nullstellensatz linking radical ideals to affine algebraic sets.',
      },
      {
        unitNumber: 5,
        title: 'Krull dimension, discrete valuation rings, and regular local rings',
        description:
          'Measure ring dimension via chains of prime ideals, prove Krull Principal Ideal Theorem, characterize discrete valuation rings (DVRs), and introduce regular local rings.',
      },
      {
        unitNumber: 6,
        title: 'Noncommutative semisimple rings and Artin-Wedderburn',
        description:
          'Classify simple and semisimple modules over noncommutative rings, characterize the Jacobson radical, and prove the Artin-Wedderburn decomposition into matrix rings over division rings.',
      },
    ],
    milestones: [
      'Computes tensor products of modules over commutative rings and verifies whether a module is flat or introduces torsion.',
      'Localizes rings and modules at prime ideals and uses Nakayama Lemma to deduce global or local module properties.',
      'Proves Noether Normalization and Hilbert Nullstellensatz and computes primary decompositions and Krull dimensions of quotient polynomial rings.',
      'Decomposes finite-dimensional semisimple algebras into direct products of matrix rings over division rings using Artin-Wedderburn.',
    ],
    misconceptions: [
      {
        title: 'Assuming two polynomial ideals with the same zero set must be equal',
        explanation:
          'Over an algebraically closed field, $V(I) = V(J)$ only means $I$ and $J$ share the same radical, not that $I = J$. In $\\mathbb{C}[x]$, the ideals $(x)$ and $(x^2)$ both vanish only at $x = 0$, yet $(x^2)$ is strictly smaller and remembers the double multiplicity at the origin.',
      },
      {
        title:
          'Thinking Noetherian and Artinian are symmetric dual conditions on commutative rings',
        explanation:
          'While ACC and DCC look mirror-symmetric in their definitions, Hopkins-Levitzki and Akizuki theorems show that every Artinian ring is automatically Noetherian of Krull dimension 0. The ring of integers $\\mathbb{Z}$ is Noetherian of dimension 1, so it is far from Artinian.',
      },
      {
        title: 'Assuming a simple noncommutative ring has no nontrivial one-sided ideals',
        explanation:
          'Simplicity of a ring forbids nontrivial two-sided ideals, not one-sided ideals. The matrix ring $M_n(\\mathbb{R})$ for $n \\ge 2$ is simple, yet matrices with a fixed set of zero columns form abundant nontrivial left ideals.',
      },
      {
        title: 'Assuming tensoring preserves injective module maps',
        explanation:
          'Tensoring with an $R$-module $M$ is always right exact, not left exact. Tensoring the injection $\\mathbb{Z} \\to \\mathbb{Z}$ (multiplication by 2) with $\\mathbb{Z}/2\\mathbb{Z}$ collapses it to the zero map, showing why flatness must be checked explicitly before preserving injections.',
      },
    ],
    faqs: [
      {
        question: 'Why does commutative algebra localize rings at prime ideals so frequently?',
        answer:
          'Localization at a prime ideal $P$ turns a global ring into a local ring $R_P$ with a unique maximal ideal, zooming in on geometry near the point $P$. Many properties (such as whether a module is zero, or whether a sequence is exact) hold globally if and only if they hold after localizing at every maximal ideal.',
      },
      {
        question: 'How does Nakayama Lemma work, and why do students forget its hypotheses?',
        answer:
          'Nakayama Lemma states that if $M$ is a finitely generated module over a local ring $(R, \\mathfrak{m})$ and $\\mathfrak{m}M = M$, then $M = 0$, which lets minimal generating sets of $M$ be read from the vector space $M/\\mathfrak{m}M$. Dropping finite generation breaks the lemma immediately: for example, $\\mathbb{Q}$ as a $\\mathbb{Z}_{(p)}$-module satisfies $p\\mathbb{Q} = \\mathbb{Q}$ even though $\\mathbb{Q}$ is nonzero.',
      },
      {
        question:
          'Why do Artin-Wedderburn and commutative algebra belong in the same graduate course?',
        answer:
          'Both study rings through their module categories and chain conditions. Commutative Noetherian theory powers algebraic geometry and number theory, while Artin-Wedderburn semisimplicity underpins group algebras $\\mathbb{C}[G]$ and finite-group representation theory.',
      },
      {
        question: 'What is the geometric intuition behind Krull dimension and Spec(R)?',
        answer:
          'In a polynomial ring over an algebraically closed field, maximal ideals correspond to points, and smaller prime ideals correspond to irreducible subvarieties such as curves and surfaces containing them. A maximal chain of prime ideals tracks nested irreducible subspaces (point inside curve inside surface), so Krull dimension matches geometric dimension.',
      },
    ],
  },
  'representation-theory': {
    courseSlug: 'representation-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Representation Theory: Graduate Open Syllabus | StudyTree',
    seoDescription:
      'Free graduate Representation Theory syllabus covering Maschke theorem, character tables, induced representations, Peter-Weyl, and highest-weight theory.',
    excerpt:
      'Representation theory turns abstract symmetries of finite groups, compact Lie groups, and Lie algebras into concrete linear actions on vector spaces so matrices and characters reveal hidden structure. This syllabus bridges finite group character theory, induction, Peter-Weyl harmonic analysis, and highest-weight classification for semisimple Lie algebras.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Finite group representations, Maschke Theorem, and Schur Lemma',
        description:
          'Translate group actions into $\\mathbb{C}[G]$-modules, prove complete reducibility via Maschke Theorem in characteristic zero, and classify intertwining maps with Schur Lemma.',
      },
      {
        unitNumber: 2,
        title: 'Character theory and character tables',
        description:
          'Prove first and second character orthogonality relations, interpret characters as an orthonormal basis of class functions, and construct complete character tables for finite groups.',
      },
      {
        unitNumber: 3,
        title: 'Induced representations, Frobenius Reciprocity, and Mackey criterion',
        description:
          'Lift subgroup representations to the ambient group via induction, compute multiplicities with Frobenius Reciprocity, and test irreducibility using Mackey restriction-induction criterion.',
      },
      {
        unitNumber: 4,
        title: 'Compact Lie groups, Haar measure, and the Peter-Weyl Theorem',
        description:
          'Average over compact Lie groups with invariant Haar measure to build unitary representations, and decompose $L^2(G)$ into matrix coefficients via the Peter-Weyl Theorem.',
      },
      {
        unitNumber: 5,
        title: 'Lie algebra representations and highest-weight theory',
        description:
          'Classify finite-dimensional representations of $\\mathfrak{sl}_2(\\mathbb{C})$, $\\mathfrak{sl}_n(\\mathbb{C})$, and general semisimple Lie algebras using weight lattices, raising and lowering operators, and Verma modules.',
      },
      {
        unitNumber: 6,
        title: 'Weyl Character Formula, Casimir operators, and Clebsch-Gordan',
        description:
          'Compute irreducible characters and dimensions via the Weyl Character Formula, use Casimir operators for complete reducibility, and decompose tensor products via Clebsch-Gordan rules.',
      },
    ],
    milestones: [
      'Constructs complete character tables for non-abelian finite groups and extracts normal subgroups and tensor decompositions directly from characters.',
      'Applies Frobenius Reciprocity and Mackey criterion to build and test irreducible induced representations.',
      'Classifies irreducible finite-dimensional representations of $\\mathfrak{sl}_2(\\mathbb{C})$ and semisimple Lie algebras by dominant integral highest weights.',
      'Decomposes tensor products of representations using character inner products and Clebsch-Gordan series.',
    ],
    misconceptions: [
      {
        title: 'Applying Maschke Theorem when the field characteristic divides |G|',
        explanation:
          'Maschke averaging divides by the group order $|G|$, which fails in modular characteristic $p$ dividing $|G|$. Over $\\mathbb{F}_p$, the cyclic group $\\mathbb{Z}/p\\mathbb{Z}$ acts on $\\mathbb{F}_p^2$ via upper triangular matrices $\\bigl(\\begin{smallmatrix} 1 & 1 \\\\ 0 & 1 \\end{smallmatrix}\\bigr)$ that leave a 1-dimensional line invariant with no invariant complement.',
      },
      {
        title: 'Thinking any orthonormal set of class functions forms a valid character table',
        explanation:
          'Row and column orthogonality are necessary but not sufficient. True irreducible characters must take positive integer values at the identity element, satisfy $\\chi(1)$ dividing $|G|$ over $\\mathbb{C}$, and decompose tensor products into non-negative integer combinations of irreducible characters.',
      },
      {
        title:
          'Assuming the highest-weight space of an irreducible representation can have dimension > 1',
        explanation:
          'In any finite-dimensional irreducible representation of a complex semisimple Lie algebra, applying lowering operators to a single highest-weight vector already spans the entire module. Consequently, the highest-weight eigenspace is always strictly 1-dimensional.',
      },
      {
        title:
          'Treating character inner product <chi, chi> = 1 as optional when checking irreducibility',
        explanation:
          'Over $\\mathbb{C}$, a character $\\chi$ decomposes as a non-negative integer sum of irreducible characters, so $\\langle \\chi, \\chi \\rangle$ equals the sum of squared multiplicities. Any representation with $\\langle \\chi, \\chi \\rangle > 1$ is strictly reducible, and only $\\langle \\chi, \\chi \\rangle = 1$ certifies irreducibility.',
      },
    ],
    faqs: [
      {
        question:
          'Why does the trace of a representation matrix determine a complex finite-group representation up to isomorphism?',
        answer:
          'Although a single matrix is not determined by its trace, a representation evaluates the trace across every group element simultaneously. Over $\\mathbb{C}$, the irreducible characters form an orthonormal basis of class functions, so taking inner products recovers the exact multiplicity of every irreducible summand uniquely.',
      },
      {
        question: 'How does Haar measure generalize finite-group averaging to compact Lie groups?',
        answer:
          'For a finite group, Maschke Theorem and character orthogonality sum over all elements and divide by $|G|$. On a compact Lie group such as $\\operatorname{SO}(3)$ or $\\operatorname{SU}(n)$, normalized invariant Haar measure replaces normalized finite sums with integrals, preserving unitary averaging and yielding the Peter-Weyl decomposition of $L^2(G)$.',
      },
      {
        question:
          'Why is sl_2(C) representation theory the backbone of all semisimple Lie algebra theory?',
        answer:
          'Every positive root of a complex semisimple Lie algebra generates a copy of $\\mathfrak{sl}_2(\\mathbb{C})$ embedded inside the algebra. Restricting a representation to each root $\\mathfrak{sl}_2$-triple forces weights to appear in symmetric integer strings, which directly produces the integrality conditions, Weyl group symmetry, and highest-weight classification.',
      },
      {
        question:
          'What is the geometric and physical meaning of Clebsch-Gordan tensor product decomposition?',
        answer:
          'When two independent systems with symmetry group $G$ are combined, the joint state space is the tensor product $V \\otimes W$. Clebsch-Gordan rules break that tensor product back into irreducible building blocks, such as coupling two quantum angular momenta (representations of $\\operatorname{SU}(2)$) into total spin states.',
      },
    ],
  },
  'lie-groups-algebras': {
    courseSlug: 'lie-groups-algebras',
    updatedAt: '2026-12-21',
    seoTitle: 'Lie Groups & Lie Algebras: Graduate Syllabus | StudyTree',
    seoDescription:
      'Free graduate Lie Groups and Lie Algebras syllabus covering matrix groups, exponential maps, BCH, Killing forms, root systems, and Dynkin diagrams.',
    excerpt:
      'Lie theory linearizes smooth continuous symmetries by associating each Lie group to its tangent Lie algebra at the identity, turning nonlinear manifold questions into finite-dimensional algebra. This syllabus builds matrix and smooth Lie groups, the exponential map and Lie correspondence, solvable and semisimple structure, and the Cartan-Killing classification via Dynkin diagrams.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Smooth Lie groups, matrix groups, and tangent Lie algebras',
        description:
          'Study smooth group manifolds including $\\operatorname{GL}(n)$, $\\operatorname{SO}(n)$, $\\operatorname{SU}(n)$, and $\\operatorname{Sp}(n)$, construct left-invariant vector fields, and identify the Lie algebra $\\mathfrak{g} = T_e G$ with its Lie bracket.',
      },
      {
        unitNumber: 2,
        title: 'The exponential map, adjoint action, and BCH formula',
        description:
          'Connect one-parameter subgroups to $\\exp \\colon \\mathfrak{g} \\to G$, analyze the adjoint representations $\\operatorname{Ad}$ and $\\operatorname{ad}$, and compute local group multiplication from brackets via Baker-Campbell-Hausdorff.',
      },
      {
        unitNumber: 3,
        title: 'Lie subgroups, homomorphisms, and Lie Three Theorems',
        description:
          'Prove the correspondence between connected simply connected Lie groups and finite-dimensional Lie algebras, and analyze covering groups and closed subgroup theorems.',
      },
      {
        unitNumber: 4,
        title: 'Solvable and nilpotent Lie algebras: Engel and Lie theorems',
        description:
          'Trace derived and lower central series, prove Engel Theorem for nilpotent algebras and Lie Theorem for simultaneous upper-triangularization of solvable algebras, and isolate the radical.',
      },
      {
        unitNumber: 5,
        title: 'Semisimple Lie algebras and the Killing form',
        description:
          'Characterize solvability and semisimplicity via Cartan Killing-form criteria, decompose semisimple algebras into simple ideals, and prove Weyl complete reducibility.',
      },
      {
        unitNumber: 6,
        title: 'Root systems, Weyl groups, and Cartan-Killing classification',
        description:
          'Construct Cartan subalgebras, root space decompositions, crystallographic root systems, Weyl chambers, and Dynkin diagrams classifying all simple Lie algebras $A_n$ through $G_2$.',
      },
    ],
    milestones: [
      'Computes tangent Lie algebras, Lie brackets, and matrix exponential flows for classical matrix groups $\\operatorname{GL}(n)$, $\\operatorname{SL}(n)$, $\\operatorname{SO}(n)$, $\\operatorname{SU}(n)$, and $\\operatorname{Sp}(n)$.',
      'Applies Lie correspondence and universal covering groups to determine when Lie algebra homomorphisms lift to global Lie group homomorphisms.',
      'Evaluates Killing forms to diagnose solvability and semisimplicity and computes explicit root space decompositions for classical Lie algebras.',
      'Constructs Cartan matrices and Dynkin diagrams from simple root angles and classifies complex simple Lie algebras into $A_n$, $B_n$, $C_n$, $D_n$, and exceptional types.',
    ],
    misconceptions: [
      {
        title: 'Assuming the exponential map exp: g -> G is always globally surjective',
        explanation:
          'While $\\exp$ is always a local diffeomorphism near 0 and is surjective for connected compact Lie groups, it can miss elements in noncompact connected groups. In $\\operatorname{SL}(2, \\mathbb{R})$, matrices with negative trace and non-diagonalizable Jordan block such as $\\bigl(\\begin{smallmatrix} -1 & 1 \\\\ 0 & -1 \\end{smallmatrix}\\bigr)$ are not exponentials of any real traceless $2 \\times 2$ matrix.',
      },
      {
        title: 'Believing isomorphic Lie algebras imply isomorphic Lie groups',
        explanation:
          'The Lie algebra only captures local structure near the identity, not global topology. Both $\\operatorname{SU}(2)$ and $\\operatorname{SO}(3)$ share the same 3-dimensional Lie algebra $\\mathfrak{su}(2) \\cong \\mathfrak{so}(3)$, yet $\\operatorname{SU}(2)$ is simply connected (topologically $S^3$) while $\\operatorname{SO}(3) \\cong \\operatorname{SU}(2)/\\{+I, -I\\}$ has fundamental group $\\mathbb{Z}/2\\mathbb{Z}$.',
      },
      {
        title: 'Treating the Lie bracket as an associative product',
        explanation:
          'The Lie bracket is skew-symmetric and generally non-associative, meaning $[X, [Y, Z]]$ does not equal $[[X, Y], Z]$. Instead, it obeys the Jacobi identity, which states that $\\operatorname{ad}_X(-) = [X, -]$ acts as a derivation on the bracket.',
      },
      {
        title: 'Ignoring the crystallographic integrality constraint on root angles',
        explanation:
          'Not every finite reflection group comes from a semisimple Lie algebra. Root systems require $2\\langle \\alpha, \\beta \\rangle / \\langle \\alpha, \\alpha \\rangle$ to be an integer, restricting angles between distinct roots strictly to 90, 120, 135, or 150 degrees and locking down the finite list of Dynkin diagrams.',
      },
    ],
    faqs: [
      {
        question:
          'Why does the Baker-Campbell-Hausdorff formula show that a Lie algebra controls local group multiplication?',
        answer:
          'Near the identity, $\\exp(X)\\exp(Y) = \\exp(Z)$ where $Z = X + Y + \\frac{1}{2}[X, Y] + \\frac{1}{12}[X, [X, Y]] - \\frac{1}{12}[Y, [X, Y]] + \\dots$ depends purely on iterated Lie brackets. Thus knowing the finite-dimensional bracket table completely determines the smooth multiplication law on a neighborhood of the identity.',
      },
      {
        question: 'How do Dynkin diagrams classify every complex simple Lie algebra?',
        answer:
          'Choosing a Cartan subalgebra yields a crystallographic root system whose simple roots have tightly restricted angles and length ratios. Encoding each simple root as a node and angles via single, double, or triple directed edges reduces classification to connected positive-definite diagrams: the four infinite families $A_n$, $B_n$, $C_n$, $D_n$ and five exceptional algebras $E_6$, $E_7$, $E_8$, $F_4$, and $G_2$.',
      },
      {
        question: 'What is the geometric role of the universal cover in Lie correspondence?',
        answer:
          'All connected Lie groups with the same Lie algebra $\\mathfrak{g}$ share a unique simply connected universal covering group $\\widetilde{G}$, and every other connected Lie group with algebra $\\mathfrak{g}$ is a quotient $\\widetilde{G} / Z$ by a discrete central subgroup $Z$. A Lie algebra map lifts globally to a group homomorphism whenever the domain group is simply connected.',
      },
      {
        question:
          'Why is smooth manifold theory listed as a prerequisite for Lie groups and Lie algebras?',
        answer:
          'Although matrix groups allow an algebraic entry point, proving general Lie theory (such as left-invariant vector fields, Frobenius integrability for Lie subgroups, and Cartan closed-subgroup theorem) relies directly on tangent spaces, flows, immersions, and smooth submanifolds.',
      },
    ],
  },
  'category-homological-algebra': {
    courseSlug: 'category-homological-algebra',
    updatedAt: '2026-12-21',
    seoTitle: 'Category Theory & Homological Algebra Syllabus | StudyTree',
    seoDescription:
      'Free graduate Category Theory and Homological Algebra syllabus covering Yoneda Lemma, adjunctions, abelian categories, Ext, Tor, and spectral sequences.',
    excerpt:
      'Category theory organizes mathematical objects by their morphisms and universal properties, while homological algebra measures the exactness failure of functors through derived invariants. This syllabus progresses from functors, Yoneda, and adjunctions through abelian categories, projective and injective resolutions, Ext and Tor, and spectral sequences.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Categories, functors, natural transformations, and Yoneda Lemma',
        description:
          'Formalize covariant and contravariant functors, natural isomorphisms, equivalences of categories, representable functors, and the Yoneda embedding.',
      },
      {
        unitNumber: 2,
        title: 'Adjoint functors, limits, colimits, and monads',
        description:
          'Construct products, pullbacks, pushouts, and general limits/colimits via universal properties, prove left adjoints preserve colimits, and connect adjunctions to monads.',
      },
      {
        unitNumber: 3,
        title: 'Abelian categories, chain complexes, and diagram chasing',
        description:
          'Work inside additive and abelian categories with kernels, cokernels, exact sequences, chain homotopies, long exact homology sequences, and the Snake and Five Lemmas.',
      },
      {
        unitNumber: 4,
        title: 'Projective, injective, and flat resolutions',
        description:
          'Characterize projective, injective, and flat modules, construct projective and injective resolutions (including injective hulls), and prove the Comparison Theorem up to chain homotopy.',
      },
      {
        unitNumber: 5,
        title: 'Derived functors: Ext, Tor, and balancing',
        description:
          'Define left and right derived functors, compute $\\operatorname{Ext}^n_R(A, B)$ and $\\operatorname{Tor}_n^R(A, B)$ over $\\mathbb{Z}$ and PIDs, interpret $\\operatorname{Ext}^1$ as module extensions, and verify balancing of Ext and Tor.',
      },
      {
        unitNumber: 6,
        title: 'Spectral sequences from filtrations and double complexes',
        description:
          'Build spectral sequences from filtered complexes and exact couples, compute $E_r$-page differentials and convergence for double complexes, and apply the Grothendieck spectral sequence.',
      },
    ],
    milestones: [
      'Uses the Yoneda Lemma and universal properties to prove uniqueness up to unique isomorphism and verify standard adjunctions such as Tensor-Hom.',
      'Executes rigorous diagram chases for the Snake Lemma, Five Lemma, and connecting homomorphisms in abelian categories.',
      'Constructs projective, injective, and flat resolutions and computes $\\operatorname{Ext}^n_R$ and $\\operatorname{Tor}_n^R$ explicitly over $\\mathbb{Z}$, fields, and polynomial rings.',
      'Tracks differentials across $E_1$, $E_2$, and $E_\\infty$ pages of double-complex and filtered spectral sequences while resolving filtration extension problems.',
    ],
    misconceptions: [
      {
        title: 'Thinking the Yoneda embedding discards information about an object',
        explanation:
          'Representing an object $A$ by its functor $\\operatorname{Hom}(-, A)$ can feel indirect at first, yet the Yoneda Lemma proves this embedding is fully faithful. Two objects are isomorphic if and only if their morphism networks into them are naturally isomorphic, so every categorical property is preserved.',
      },
      {
        title: 'Assuming every projective module must be free',
        explanation:
          'Free modules are projective, and over PIDs or local rings every finitely generated projective module is free, but that fails in general rings. In the Dedekind domain $\\mathbb{Z}[\\sqrt{-5}]$, a non-principal ideal such as $(2, 1 + \\sqrt{-5})$ is finitely generated projective of rank 1 yet not free.',
      },
      {
        title: 'Treating spectral sequence collapse at E_2 as the complete homology answer',
        explanation:
          'When all higher differentials vanish, the $E_\\infty$ page gives only the associated graded quotients of a filtration on the target group $H_n$, not $H_n$ itself. Recovering $H_n$ still requires solving short exact extension problems between consecutive filtration layers.',
      },
      {
        title: 'Reversing variance when applying contravariant Hom(-, B) functors',
        explanation:
          "Applying $\\operatorname{Hom}(-, B)$ reverses all arrows, turning a short exact sequence $0 \\to A \\to A' \\to A'' \\to 0$ into $0 \\to \\operatorname{Hom}(A'', B) \\to \\operatorname{Hom}(A', B) \\to \\operatorname{Hom}(A, B)$. Forgetting this reversal misplaces which end loses exactness and swaps $\\operatorname{Ext}^1$ coboundary directions.",
      },
    ],
    faqs: [
      {
        question:
          'Why do mathematicians define Ext and Tor via resolutions instead of a single closed formula?',
        answer:
          'Hom and tensor functors are only half-exact, so applying them to a short exact sequence loses information at one end. Replacing a module by a projective or injective resolution produces a chain complex whose homology is independent of the chosen resolution and extends the half-exact sequence into a canonical long exact sequence.',
      },
      {
        question:
          'What makes adjoint functors such a unifying concept across graduate mathematics?',
        answer:
          'An adjunction $\\operatorname{Hom}(F(X), Y) \\cong \\operatorname{Hom}(X, G(Y))$ captures canonical pairs such as free-forgetful functors, tensor-Hom, abelianization-inclusion, and induction-restriction in representation theory. Recognizing an adjunction immediately guarantees that the left adjoint $F$ preserves all colimits and the right adjoint $G$ preserves all limits.',
      },
      {
        question: 'How does balancing of Ext and Tor simplify homological computations?',
        answer:
          '$\\operatorname{Tor}_n^R(A, B)$ gives the exact same group whether you take a projective resolution of $A$ and tensor with $B$, or resolve $B$ and tensor with $A$; likewise $\\operatorname{Ext}^n_R(A, B)$ can be computed by resolving $A$ projectively or $B$ injectively. Choosing whichever module has the shorter resolution often collapses a long calculation to two steps.',
      },
      {
        question:
          'When is a spectral sequence genuinely needed instead of a single long exact sequence?',
        answer:
          'A single short exact sequence of complexes yields one long exact sequence, which corresponds to a two-step filtration. Whenever a space or complex is filtered into three or more layers (such as fibrations in topology or composed derived functors in Grothendieck spectral sequence), a spectral sequence systematically tracks successive differentials between all layers.',
      },
    ],
  },
  'analytic-number-theory': {
    courseSlug: 'analytic-number-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Analytic Number Theory: Graduate Open Syllabus | StudyTree',
    seoDescription:
      'Free graduate Analytic Number Theory syllabus covering Dirichlet series, Riemann zeta, Prime Number Theorem, L-functions, sieves, and the circle method.',
    excerpt:
      'Analytic number theory brings complex analysis, contour integration, and Fourier cancellation to bear on discrete questions about prime numbers and additive representations. This syllabus builds from arithmetic functions and the Riemann zeta function through the Prime Number Theorem, Dirichlet $L$-functions, explicit zero formulas, sieves, and the Hardy-Littlewood circle method.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Arithmetic functions, Dirichlet series, and Chebyshev bounds',
        description:
          'Analyze Dirichlet convolution, Mobius inversion, abscissas of convergence for Dirichlet series, and elementary Chebyshev upper and lower bounds for the prime-counting function $\\pi(x)$.',
      },
      {
        unitNumber: 2,
        title: 'The Riemann zeta function, Euler product, and functional equation',
        description:
          'Link $\\zeta(s)$ to primes via the Euler product on $\\operatorname{Re}(s) > 1$, continue $\\zeta(s)$ meromorphically across $\\mathbb{C}$, prove the functional equation $\\xi(s) = \\xi(1 - s)$, and derive Perron contour formula.',
      },
      {
        unitNumber: 3,
        title: 'Zero-free regions and the Prime Number Theorem',
        description:
          'Prove non-vanishing on $\\operatorname{Re}(s) = 1$ using the $3 + 4\\cos(\\theta) + \\cos(2\\theta) \\ge 0$ inequality, establish classical zero-free regions, and deduce the Prime Number Theorem for $\\psi(x)$ and $\\pi(x)$.',
      },
      {
        unitNumber: 4,
        title: 'Dirichlet characters, L-functions, and primes in progressions',
        description:
          'Use character orthogonality to isolate residue classes modulo $q$, prove $L(1, \\chi) \\ne 0$ for non-principal characters, and establish Dirichlet theorem on infinitely many primes in arithmetic progressions.',
      },
      {
        unitNumber: 5,
        title: 'Explicit formulas, Riemann Hypothesis, and GRH',
        description:
          'Derive explicit formulas expressing Chebyshev $\\psi(x)$ as $x$ minus a sum over nontrivial zeros $\\rho$ of $\\zeta(s)$, and trace how the Riemann Hypothesis and GRH control prime error terms.',
      },
      {
        unitNumber: 6,
        title: 'Sieve methods and the Hardy-Littlewood circle method',
        description:
          'Estimate sifted sets via the Selberg sieve and large sieve inequality, and decompose additive counting problems like Waring and Goldbach into major and minor arcs via the circle method.',
      },
    ],
    milestones: [
      'Manipulates Dirichlet series and Mobius inversions cleanly and determines half-planes of absolute and conditional convergence.',
      'Proves analytic continuation and the functional equation of $\\zeta(s)$ and verifies the trigonometric argument ruling out zeros on $\\operatorname{Re}(s) = 1$.',
      'Connects zero-free regions of $\\zeta(s)$ and Dirichlet $L$-functions directly to explicit error terms in the Prime Number Theorem and primes in arithmetic progressions.',
      'Sets up Selberg sieve weights and major/minor arc decompositions in the Hardy-Littlewood circle method for additive problems.',
    ],
    misconceptions: [
      {
        title: 'Treating zeta(-1) = -1/12 as literal convergence of 1 + 2 + 3 + ...',
        explanation:
          'The Dirichlet series $\\sum n^{-s}$ converges only for $\\operatorname{Re}(s) > 1$ and diverges wildly at $s = -1$. The value $-1/12$ comes strictly from evaluating the unique meromorphic analytic continuation of $\\zeta(s)$ at $s = -1$, not from summing positive integers in $\\mathbb{R}$.',
      },
      {
        title: 'Applying the Euler product formula inside the critical strip Re(s) <= 1',
        explanation:
          'The Euler product over primes converges absolutely for $\\operatorname{Re}(s) > 1$, which explains why $\\zeta(s)$ has no zeros there. Inside $0 \\le \\operatorname{Re}(s) \\le 1$, the Euler product diverges, so nontrivial zeros arise from the analytic continuation rather than vanishing Euler factors.',
      },
      {
        title: 'Assuming the Prime Number Theorem error term is independent of zeta zeros',
        explanation:
          'The explicit formula links prime fluctuations directly to the real parts of nontrivial zeros $\\rho$ of $\\zeta(s)$. Improving the bound on $|\\pi(x) - \\operatorname{Li}(x)|$ toward $O(\\sqrt{x}\\log x)$ is mathematically equivalent to pushing the zero-free region all the way to the critical line $\\operatorname{Re}(s) = 1/2$.',
      },
      {
        title:
          'Overlooking the special challenge of real quadratic characters when proving L(1, chi) != 0',
        explanation:
          'For complex Dirichlet characters, conjugate symmetry helps prevent a double zero at $s = 1$, whereas real quadratic characters require separate treatment (such as Landau theorem on positive Dirichlet series or class number formulas) to prove $L(1, \\chi) \\ne 0$.',
      },
    ],
    faqs: [
      {
        question: 'Why does proving zeta(1 + it) != 0 unlock the Prime Number Theorem?',
        answer:
          "Via Perron formula, the prime-counting sum $\\psi(x)$ is recovered as a contour integral of $-\\frac{\\zeta'(s)}{\\zeta(s)}\\,\\frac{x^s}{s}$. The simple pole of $\\zeta(s)$ at $s = 1$ contributes the main term $x$, and ruling out zeros on the entire line $\\operatorname{Re}(s) = 1$ lets the contour shift slightly left so all remaining terms are strictly $o(x)$.",
      },
      {
        question:
          'How do Dirichlet characters isolate primes in a specific arithmetic progression a mod q?',
        answer:
          'Dirichlet characters are homomorphisms from $(\\mathbb{Z}/q\\mathbb{Z})^*$ to the unit circle, extended periodically by zero on integers sharing a factor with $q$. By finite-group character orthogonality, averaging $\\chi(n)\\overline{\\chi(a)}$ over all characters modulo $q$ equals 1 when $n \\equiv a \\pmod{q}$ and 0 otherwise, turning progression sums into linear combinations of $L$-functions.',
      },
      {
        question: 'What is the parity problem in sieve methods like the Selberg sieve?',
        answer:
          'Combinatorial sieves rely only on divisibility counts in arithmetic progressions, which cannot easily tell apart numbers with an even versus odd number of prime factors. As a result, pure sieves naturally produce sharp upper bounds and almost-prime results (like Chen theorem) without directly yielding exact lower bounds for twin primes or Goldbach.',
      },
      {
        question:
          'How does the Hardy-Littlewood circle method divide an additive problem into major and minor arcs?',
        answer:
          'Counting representations of $N$ as a sum of $k$ powers or primes becomes an integral over $[0, 1]$ of a generating exponential sum. Near rational points with small denominators (major arcs), the exponential sum resonates coherently and yields the main asymptotic term; elsewhere (minor arcs), Weyl or Vinogradov cancellation bounds show the contribution is lower order.',
      },
    ],
  },
  'algebraic-number-theory': {
    courseSlug: 'algebraic-number-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Algebraic Number Theory: Graduate Open Syllabus | StudyTree',
    seoDescription:
      'Free graduate Algebraic Number Theory syllabus: rings of integers, Dedekind domains, class groups, Dirichlet units, p-adic fields, and class field theory.',
    excerpt:
      'Algebraic number theory restores unique factorization beyond the rational integers by shifting from elements to ideals in Dedekind domains, where geometry of numbers and local completions measure arithmetic complexity. This syllabus covers number fields, ideal class groups, Dirichlet Unit Theorem, $p$-adic local fields, and an introduction to Class Field Theory.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Number fields, rings of integers, discriminants, and norms',
        description:
          'Construct the ring of integers $\\mathcal{O}_K$ of a finite extension $K/\\mathbb{Q}$, compute integral bases and field discriminants, and use norms and traces to test divisibility and integrality.',
      },
      {
        unitNumber: 2,
        title: 'Dedekind domains and prime ideal factorization',
        description:
          'Prove unique factorization of fractional ideals in $\\mathcal{O}_K$, define ramification index $e$ and inertia degree $f$, verify $\\sum e_i f_i = [K : \\mathbb{Q}]$, and apply Dedekind-Kummer splitting.',
      },
      {
        unitNumber: 3,
        title: 'Ideal class groups and Minkowski geometry of numbers',
        description:
          'Embed $\\mathcal{O}_K$ as a lattice in $\\mathbb{R}^{r_1} \\times \\mathbb{C}^{r_2}$, apply Minkowski Convex Body Theorem to bound ideal norms, prove finiteness of the class number $h_K$, and compute small class groups.',
      },
      {
        unitNumber: 4,
        title: 'Dirichlet Unit Theorem and regulators',
        description:
          'Map units $\\mathcal{O}_K^*$ into logarithmic space to prove $\\mathcal{O}_K^* \\cong \\mu_K \\times \\mathbb{Z}^{r_1 + r_2 - 1}$, determine fundamental units of real quadratic fields, and define the regulator.',
      },
      {
        unitNumber: 5,
        title: 'Valuations, p-adic fields Q_p, local fields, and Hensel Lemma',
        description:
          'Complete $\\mathbb{Q}$ and number fields at non-archimedean absolute values to build $\\mathbb{Q}_p$ and $\\mathbb{Z}_p$, analyze ultrametric geometry, and lift modular roots via Hensel Lemma.',
      },
      {
        unitNumber: 6,
        title: 'Introduction to Class Field Theory and Artin reciprocity',
        description:
          'Survey the classification of abelian extensions of number fields via ray class groups, Frobenius elements, ideles and adeles, and the Artin Reciprocity Law.',
      },
    ],
    milestones: [
      'Determines the full ring of integers $\\mathcal{O}_K$ and discriminant for quadratic and cyclotomic fields without misidentifying non-maximal orders.',
      'Factors rational primes into prime ideals in $\\mathcal{O}_K$, identifies ramified primes via the discriminant, and checks $\\sum e_i f_i = [K : \\mathbb{Q}]$.',
      'Computes ideal class numbers using Minkowski bounds and finds fundamental units and unit ranks using Dirichlet Unit Theorem.',
      'Applies Hensel Lemma to solve polynomial congruences in $\\mathbb{Z}_p$ and $\\mathbb{Q}_p$ and explains how local completions assemble into global arithmetic.',
    ],
    misconceptions: [
      {
        title: 'Confusing unique factorization of ideals with unique factorization of elements',
        explanation:
          'Every ring of integers $\\mathcal{O}_K$ is a Dedekind domain, so every nonzero ideal factors uniquely into prime ideals, yet elements can still factor in multiple irreducible ways. In $\\mathbb{Z}[\\sqrt{-5}]$, $6 = 2 \\cdot 3 = (1 + \\sqrt{-5})(1 - \\sqrt{-5})$, while the ideal $(6)$ factors uniquely into a product of prime ideals.',
      },
      {
        title: 'Assuming Z[alpha] is always the full ring of integers O_K',
        explanation:
          'The subring $\\mathbb{Z}[\\alpha]$ generated by a primitive algebraic integer can have strictly finite index inside $\\mathcal{O}_K$. For $K = \\mathbb{Q}(\\sqrt{5})$, $\\mathbb{Z}[\\sqrt{5}]$ misses the golden ratio $(1 + \\sqrt{5})/2$, and computing class numbers or prime splitting in a non-maximal order fails Dedekind domain axioms.',
      },
      {
        title: 'Miscounting the rank in Dirichlet Unit Theorem as r_1 + r_2',
        explanation:
          'Every unit $u \\in \\mathcal{O}_K^*$ has norm $+1$ or $-1$, so the sum of $\\log|\\sigma_i(u)|$ over all real embeddings plus $2\\log|\\tau_j(u)|$ over complex conjugate pairs equals 0. That trace-zero hyperplane removes one dimension, leaving free rank $r_1 + r_2 - 1$ (while roots of unity form the finite torsion subgroup).',
      },
      {
        title: 'Applying Euclidean metric intuition to p-adic ultrametric spaces',
        explanation:
          'In $\\mathbb{Q}_p$, the strong triangle inequality $|x + y|_p \\le \\max(|x|_p, |y|_p)$ makes every triangle isosceles and makes every point inside an open ball its center. As a result, balls are simultaneously open and closed, and a series converges in $\\mathbb{Q}_p$ if and only if its terms approach 0.',
      },
    ],
    faqs: [
      {
        question: 'What does the ideal class group Cl(K) measure in algebraic number theory?',
        answer:
          'The ideal class group is the quotient of fractional ideals by principal fractional ideals. Its size $h_K$ equals 1 if and only if $\\mathcal{O}_K$ is a principal ideal domain (and hence a unique factorization domain); larger class numbers quantify exactly how far element factorization deviates from uniqueness.',
      },
      {
        question:
          'How does Minkowski Convex Body Theorem prove the class number h_K is always finite?',
        answer:
          'Embedding $\\mathcal{O}_K$ into Minkowski space turns every ideal into a full-rank lattice whose covolume scales with its norm. Minkowski theorem guarantees a nonzero element of small norm inside every ideal class, showing that every ideal class contains an integral ideal of norm below the explicit Minkowski bound, leaving only finitely many candidates.',
      },
      {
        question: 'Which rational primes ramify in a number field K/Q?',
        answer:
          'Dedekind theorem shows that a rational prime $p$ ramifies in $\\mathcal{O}_K$ (meaning some prime ideal above $p$ appears with exponent $e_i > 1$) if and only if $p$ divides the field discriminant $d_K$. Since $d_K$ is a nonzero integer, only finitely many primes ramify in any number field.',
      },
      {
        question: 'Why are p-adic fields Q_p essential to modern algebraic number theory?',
        answer:
          'Completing a number field at a prime ideal isolates arithmetic at one prime at a time, where Hensel Lemma lets roots modulo $p$ lift directly to exact local solutions. Local-global principles (such as Hasse-Minkowski for quadratic forms) and adelic Class Field Theory then reassemble these local answers into global theorems.',
      },
    ],
  },
  'algebraic-k-theory': {
    courseSlug: 'algebraic-k-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Algebraic K-Theory: Graduate Math Open Syllabus | StudyTree',
    seoDescription:
      'Free graduate Algebraic K-Theory syllabus covering Grothendieck K_0, Bass K_1, Milnor K_2, Quillen Plus and Q-constructions, and Waldhausen S-construction.',
    excerpt:
      'Algebraic K-theory packages algebraic invariants of projective modules, invertible matrices, and exact categories into a sequence of abelian groups $K_n(R)$ constructed through homotopy theory. This syllabus progresses from classical $K_0$, $K_1$, and $K_2$ through Quillen higher K-theory, Waldhausen spectra, and links to motivic cohomology and zeta values.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Grothendieck group K_0(R), class groups, and Picard groups',
        description:
          'Construct $K_0(R)$ from finitely generated projective modules, relate $K_0(R)$ to $\\mathbb{Z} \\oplus \\operatorname{Pic}(R)$ for Dedekind domains, compare with $G_0(R)$ of coherent modules, and apply devissage.',
      },
      {
        unitNumber: 2,
        title: 'Bass K_1(R), elementary matrices, and Whitehead Lemma',
        description:
          'Define $K_1(R) = \\operatorname{GL}(R)/E(R)$, prove Whitehead Lemma showing $E(R) = [\\operatorname{GL}(R), \\operatorname{GL}(R)]$, separate determinants into $\\operatorname{SK}_1(R)$, and study Mennicke symbols and Whitehead torsion.',
      },
      {
        unitNumber: 3,
        title: 'Milnor K_2(R), Steinberg groups, and Matsumoto Theorem',
        description:
          'Construct the Steinberg group $\\operatorname{St}(R)$ as the universal central extension of $E(R)$, identify $K_2(R) \\cong H_2(E(R), \\mathbb{Z})$, and compute $K_2(F)$ of fields via Matsumoto symbol relations.',
      },
      {
        unitNumber: 4,
        title: 'Quillen Plus Construction and higher K-groups',
        description:
          'Attach 2- and 3-cells to the classifying space $B\\operatorname{GL}(R)$ to kill the perfect subgroup $E(R)$ while preserving integer homology, defining $K_n(R) = \\pi_n(B\\operatorname{GL}(R)^+)$.',
      },
      {
        unitNumber: 5,
        title: 'Quillen Q-construction and Waldhausen S-construction',
        description:
          'Generalize higher K-theory to exact categories via Quillen $Q$-construction and to categories with cofibrations and weak equivalences via Waldhausen $S_\\bullet$-construction.',
      },
      {
        unitNumber: 6,
        title: 'Motivic cohomology, algebraic cycles, and topological cyclic homology',
        description:
          'Explore modern bridges from algebraic K-theory to Chow groups, Bloch-Kato and motivic spectral sequences, special values of Dedekind zeta functions, and trace methods via TC.',
      },
    ],
    milestones: [
      'Computes $K_0(R)$ and $K_1(R)$ for fields, local rings, PIDs, and Dedekind domains, identifying rank, Picard, and determinant summands.',
      'Verifies Steinberg commutator relations and computes Steinberg symbols in $K_2(F)$ using Matsumoto Theorem.',
      'Proves Whitehead Lemma and explains how Quillen Plus Construction preserves integer homology while realizing $K_1(R)$ as $\\pi_1(B\\operatorname{GL}(R)^+)$.',
      'Formulates exact-category localization and devissage arguments using Quillen $Q$-construction and Waldhausen cofibrations.',
    ],
    misconceptions: [
      {
        title: 'Assuming K_0(R) only detects free module rank',
        explanation:
          'For fields, local rings, and PIDs, every finitely generated projective module is free and $K_0(R) \\cong \\mathbb{Z}$, which tempts learners to equate $K_0$ with rank. For a Dedekind domain $R$, $K_0(R) \\cong \\mathbb{Z} \\oplus \\operatorname{Cl}(R)$, so non-free projective modules directly record the ideal class group.',
      },
      {
        title: 'Thinking Quillen Plus Construction alters homology or kills all of pi_1',
        explanation:
          'Attaching 2- and 3-cells in $B\\operatorname{GL}(R) \\to B\\operatorname{GL}(R)^+$ kills strictly the perfect commutator subgroup $E(R) = [\\operatorname{GL}(R), \\operatorname{GL}(R)]$, leaving $\\pi_1(B\\operatorname{GL}(R)^+) \\cong \\operatorname{GL}(R)/E(R) = K_1(R)$. By design, the map induces isomorphisms on all integer homology groups $H_n(-, \\mathbb{Z})$.',
      },
      {
        title: 'Assuming Milnor K-theory agrees with Quillen K-theory in degrees n >= 3',
        explanation:
          'For any field $F$, Milnor $K_n^M(F)$ and Quillen $K_n(F)$ match identically for $n = 0, 1, 2$ (via Matsumoto Theorem). Starting at $n = 3$, they diverge: Quillen $K_n(F)$ carries rich indecomposable elements and torsion tied to homotopy groups of spheres and etale cohomology.',
      },
      {
        title: 'Declaring matrices trivial in K_1(R) without elementary reduction',
        explanation:
          'Having determinant 1 over a commutative ring $R$ does not automatically put a matrix into $E(R)$. The quotient $\\operatorname{SK}_1(R) = \\operatorname{SL}(R)/E(R)$ vanishes for Euclidean domains and local rings, but can be nontrivial for more general rings and group rings.',
      },
    ],
    faqs: [
      {
        question:
          'Why does algebraic K-theory require homotopy theory to define K_n(R) for n >= 3?',
        answer:
          'Classical definitions of $K_0$, $K_1$, and $K_2$ are purely algebraic, but no purely elementary matrix formula produced the exact localization sequences algebraists needed in higher degrees. Quillen breakthrough realized $K_n(R)$ as homotopy groups of a topological space ($B\\operatorname{GL}(R)^+$ or $\\Omega BQP(R)$), unlocking fibration sequences, Bott periodicity analogs, and spectral sequences.',
      },
      {
        question:
          'How does the Swan Theorem connect algebraic K_0(R) to topological vector bundles?',
        answer:
          'For a compact Hausdorff space $X$, Serre-Swan Theorem establishes an equivalence between continuous vector bundles over $X$ and finitely generated projective modules over the ring $C(X)$ of continuous functions. Thus algebraic $K_0(C(X))$ recovers topological $K^0(X)$, unifying bundle classification with module theory.',
      },
      {
        question: 'What is the difference between Quillen Plus Construction and Q-construction?',
        answer:
          'The Plus Construction applies directly to the ring $R$ via its general linear group $B\\operatorname{GL}(R)$ and is well suited to computations with group homology and matrices. The $Q$-construction works on any exact category (such as coherent sheaves on a scheme), enabling fundamental theorems like devissage, resolution, and localization that are awkward for $B\\operatorname{GL}(R)^+$.',
      },
      {
        question: 'How are higher algebraic K-groups of number rings connected to zeta functions?',
        answer:
          'Borel proved that the ranks of $K_{2m-1}(\\mathcal{O}_K)$ match the order of vanishing of the Dedekind zeta function $\\zeta_K(s)$ at negative integers $1 - m$, generalizing Dirichlet Unit Theorem for $K_1$. Deeper conjectures of Lichtenbaum and Quillen relate the exact finite orders of torsion K-groups to rational special values of $\\zeta_K(1 - m)$.',
      },
    ],
  },
  'algebraic-topology': {
    courseSlug: 'algebraic-topology',
    updatedAt: '2026-12-21',
    seoTitle: 'Algebraic Topology: Graduate Math Open Syllabus | StudyTree',
    seoDescription:
      'Free graduate Algebraic Topology syllabus covering fundamental groups, covering spaces, singular and cellular homology, cup products, and Poincare duality.',
    excerpt:
      'Algebraic topology assigns homotopy-invariant groups and rings to topological spaces so subtle deformation and classification questions become computable algebra. This syllabus builds fundamental groups, covering space Galois theory, singular and cellular homology, cohomology rings with cup products, Poincare duality, and higher homotopy groups.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Homotopy, fundamental group pi_1, and Seifert-van Kampen',
        description:
          'Define path homotopy and loop concatenation, prove homotopy invariance of $\\pi_1(X, x_0)$, compute $\\pi_1(S^1) \\cong \\mathbb{Z}$, and assemble fundamental groups of glued spaces via Seifert-van Kampen.',
      },
      {
        unitNumber: 2,
        title: 'Covering spaces, universal covers, and deck transformations',
        description:
          'Prove path and homotopy lifting properties, establish the Galois correspondence between connected covering spaces and subgroups of $\\pi_1$, and classify deck transformation groups.',
      },
      {
        unitNumber: 3,
        title: 'Singular and simplicial homology, excision, and Mayer-Vietoris',
        description:
          'Construct singular chain complexes, derive long exact sequences of pairs, apply excision and homotopy invariance, and compute homology by gluing open covers with Mayer-Vietoris.',
      },
      {
        unitNumber: 4,
        title: 'CW complexes and cellular homology computations',
        description:
          'Build spaces inductively by attaching $n$-cells, identify cellular boundary maps via local mapping degrees, and compute homology for spheres, tori, surfaces, $\\mathbb{R}P^n$, and $\\mathbb{C}P^n$.',
      },
      {
        unitNumber: 5,
        title: 'Cohomology, Universal Coefficient Theorem, and cup products',
        description:
          'Dualize chain complexes to singular cohomology, relate homology and cohomology through Ext and Tor in Universal Coefficient Theorems, and equip $H^*(X; R)$ with the graded-commutative cup product.',
      },
      {
        unitNumber: 6,
        title: 'Poincare duality and higher homotopy groups',
        description:
          'Prove Poincare duality $H^k(M) \\cong H_{n-k}(M)$ for closed orientable manifolds via cap products, introduce higher homotopy groups $\\pi_n(X)$, and analyze long exact sequences of fibrations.',
      },
    ],
    milestones: [
      'Computes fundamental groups and classifies connected covering spaces using Seifert-van Kampen and the Galois correspondence.',
      'Calculates singular and cellular homology groups of CW complexes (including surfaces, $\\mathbb{R}P^n$, and $\\mathbb{C}P^n$) via Mayer-Vietoris and attaching-map degrees.',
      'Determines cohomology ring structures using the cup product and Universal Coefficient Theorem to distinguish spaces with identical cohomology groups.',
      'Applies Poincare duality and fibration long exact sequences to constrain manifold invariants and higher homotopy groups.',
    ],
    misconceptions: [
      {
        title: 'Assuming isomorphic cohomology groups force isomorphic cohomology rings',
        explanation:
          'Additive groups can coincide while multiplicative cup products differ sharply. The wedge sum $S^2 \\vee S^4$ and complex projective plane $\\mathbb{C}P^2$ have identical integer cohomology groups in every degree, yet $\\mathbb{C}P^2$ has a nontrivial square $\\alpha \\smile \\alpha = \\beta$ in $H^4$ while all positive-degree cup products vanish in $S^2 \\vee S^4$.',
      },
      {
        title: 'Confusing the fundamental group pi_1(X) with first homology H_1(X)',
        explanation:
          'Although both detect 1-dimensional loops, $\\pi_1(X)$ is sensitive to loop order and can be richly non-abelian (as on a figure-eight or genus-2 surface). By Hurewicz Theorem, $H_1(X; \\mathbb{Z})$ is strictly the abelianization $\\pi_1(X)/[\\pi_1, \\pi_1]$, losing commutator structure.',
      },
      {
        title: 'Dropping the alternating sign in the Mayer-Vietoris sequence',
        explanation:
          'In the short exact sequence of chains for $A \\cup B$, the inclusion map from $A \\cap B$ sends $c$ to $(i(c), -j(c))$ while the sum map sends $(a, b)$ to $a + b$. Omitting the minus sign breaks exactness because the composition fails to vanish.',
      },
      {
        title: 'Applying excision without checking closure lies in the interior',
        explanation:
          'Excision $H_n(X \\setminus Z, A \\setminus Z) \\cong H_n(X, A)$ holds only when the closure of $Z$ is contained strictly inside the interior of $A$. Excising a subset whose closure meets the boundary of $A$ can break the isomorphism on badly behaved pairs.',
      },
    ],
    faqs: [
      {
        question: 'Why does algebraic topology introduce cohomology if it is dual to homology?',
        answer:
          'By the Universal Coefficient Theorem, cohomology groups carry roughly the same additive data as homology plus Ext torsion shifts, yet cohomology is contravariant and supports the graded-commutative cup product. That ring structure distinguishes non-homotopy-equivalent spaces like $\\mathbb{C}P^2$ and $S^2 \\vee S^4$ and unlocks Poincare duality on manifolds.',
      },
      {
        question:
          'When should you use cellular homology instead of Mayer-Vietoris or singular chains?',
        answer:
          'Singular chain groups are uncountably generated and impractical for direct computation, whereas a finite CW structure replaces them with tiny finite-rank cellular chain groups whose ranks equal the cell counts. Whenever a space has a clean CW decomposition (such as $\\mathbb{R}P^n$, $\\mathbb{C}P^n$, or surfaces), cellular homology is usually the fastest route.',
      },
      {
        question: 'Why are higher homotopy groups pi_n(X) harder to compute than homology groups?',
        answer:
          'Unlike homology, higher homotopy groups fail excision: gluing two spaces along a contractible overlap does not yield a Mayer-Vietoris sequence for $\\pi_n$. Even spheres have extraordinarily rich higher homotopy groups (such as $\\pi_3(S^2) \\cong \\mathbb{Z}$ via the Hopf fibration), requiring fibrations and spectral sequences to study.',
      },
      {
        question: 'What role does orientation play in Poincare duality for manifolds?',
        answer:
          'Poincare duality caps cohomology classes against a fundamental homology class $[M] \\in H_n(M; \\mathbb{Z})$, which exists over $\\mathbb{Z}$ only when the closed $n$-manifold $M$ is orientable. For non-orientable closed manifolds such as the Klein bottle or $\\mathbb{R}P^2$, Poincare duality still holds cleanly with $\\mathbb{Z}/2\\mathbb{Z}$ coefficients.',
      },
    ],
  },
  'differential-topology': {
    courseSlug: 'differential-topology',
    updatedAt: '2026-12-21',
    seoTitle: 'Differential Topology: Graduate Open Syllabus | StudyTree',
    seoDescription:
      'Free graduate Differential Topology syllabus: smooth manifolds, vector fields, differential forms, Stokes theorem, transversality, de Rham, and Morse theory.',
    excerpt:
      'Differential topology uses smooth calculus, tangent bundles, and generic intersection geometry to classify manifolds up to diffeomorphism without fixing a Riemannian metric. This syllabus develops smooth atlases, vector fields, differential forms and Stokes Theorem, Sard and transversality theorems, de Rham cohomology, and Morse handlebody decompositions.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Smooth manifolds, partitions of unity, immersions, and embeddings',
        description:
          'Build smooth atlases and smooth maps, glue local data via partitions of unity, apply the Constant Rank Theorem, and separate submersions, immersions, and topological embeddings.',
      },
      {
        unitNumber: 2,
        title: 'Tangent bundles, vector fields, flows, and Frobenius Theorem',
        description:
          'Construct tangent and cotangent bundles $TM$ and $T^*M$, integrate vector fields into local flows, compute Lie brackets, and characterize integrable distributions via the Frobenius Theorem.',
      },
      {
        unitNumber: 3,
        title: 'Differential forms, orientation, and Stokes Theorem',
        description:
          'Develop exterior algebra and the exterior derivative $d$ satisfying $d^2 = 0$, orient manifolds with boundary, and prove the unified Stokes Theorem integrating $d\\omega$ over $M$.',
      },
      {
        unitNumber: 4,
        title: 'Transversality, Sard Theorem, Whitney Embedding, and mod-2 intersection',
        description:
          'Prove that critical values have measure zero via Sard Theorem, embed smooth $n$-manifolds into $\\mathbb{R}^{2n+1}$ via Whitney, and define homotopy-invariant mod-2 intersection numbers through transversality.',
      },
      {
        unitNumber: 5,
        title: 'De Rham cohomology and Mayer-Vietoris',
        description:
          'Measure the gap between closed and exact differential forms via $H^*_{\\mathrm{dR}}(M)$, prove Poincare Lemma and homotopy invariance, compute groups with Mayer-Vietoris, and link to singular cohomology via de Rham Theorem.',
      },
      {
        unitNumber: 6,
        title: 'Morse theory, handlebodies, and cobordism',
        description:
          'Analyze non-degenerate critical points via the Morse Lemma, derive Morse inequalities and CW/handlebody decompositions from critical indices, and introduce oriented and unoriented cobordism.',
      },
    ],
    milestones: [
      'Constructs smooth atlases, verifies regular values via the Regular Value Theorem, and distinguishes immersions from smooth embeddings.',
      'Computes Lie brackets, exterior derivatives, pullbacks of differential forms, and oriented boundary integrals using Stokes Theorem.',
      'Applies Sard Theorem and transversality to compute mod-2 intersection numbers and mapping degrees.',
      'Calculates de Rham cohomology via Mayer-Vietoris and reconstructs manifold topology and Euler characteristic from Morse critical-point indices.',
    ],
    misconceptions: [
      {
        title: 'Assuming an immersion cannot intersect itself',
        explanation:
          'An immersion only requires an injective differential $dF_p$ at every point, which guarantees local injectivity rather than global injectivity. A figure-eight curve in $\\mathbb{R}^2$ has nonvanishing velocity everywhere yet crosses itself, so it is an immersion without being an embedding.',
      },
      {
        title: 'Conflating transversality with orthogonal intersection',
        explanation:
          'Transversality is a purely differential-topological condition that needs no inner product or angle measurement. Two submanifolds $Y$ and $Z$ intersect transversely at $p$ whenever their tangent spaces together span the ambient tangent space: $T_p Y + T_p Z = T_p X$, at any nonzero angle.',
      },
      {
        title: 'Applying the Morse Lemma at degenerate critical points',
        explanation:
          'The Morse Lemma puts a smooth function into standard quadratic coordinates near a critical point only when the Hessian matrix has nonzero determinant. Degenerate critical points such as a monkey saddle $z = x^3 - 3xy^2$ fail non-degeneracy and cannot be assigned a single Morse index without perturbation.',
      },
      {
        title:
          'Dropping the outward-normal convention for induced boundary orientation in Stokes Theorem',
        explanation:
          'Stokes Theorem depends on orienting the boundary $\\partial M$ using the outward-pointing normal first convention. Reversing or inconsistently choosing boundary orientations flips the sign of the boundary integral and breaks cancellation across shared interior faces.',
      },
    ],
    faqs: [
      {
        question: 'What is the difference between differential topology and Riemannian geometry?',
        answer:
          'Differential topology studies properties preserved under smooth diffeomorphisms, such as de Rham cohomology, intersection numbers, and Morse handle decompositions, without introducing lengths or angles. Riemannian geometry equips a smooth manifold with an inner product (metric tensor) on every tangent space to measure geodesics and curvature.',
      },
      {
        question: 'Why is Sard Theorem the engine behind transversality and Whitney Embedding?',
        answer:
          'Sard Theorem guarantees that the set of critical values of any smooth map has measure zero, so regular values are dense. Because regularity is open and dense in parameter families, almost any small perturbation makes two submanifolds intersect transversely or eliminates self-intersections in high ambient dimensions.',
      },
      {
        question: 'How does Morse theory turn calculus of critical points into global topology?',
        answer:
          'As a level set $\\{f \\le c\\}$ sweeps past a non-degenerate critical point of Morse index $\\lambda$ (the number of negative eigenvalues of the Hessian), the sublevel set changes homotopy type by attaching a $\\lambda$-dimensional cell (or handle). Counting critical points by index directly bounds Betti numbers and computes the Euler characteristic.',
      },
      {
        question: 'How does de Rham cohomology bridge smooth analysis and algebraic topology?',
        answer:
          'De Rham cohomology is defined purely from smooth differential forms as closed forms modulo exact forms, using calculus and integration. Remarkably, de Rham Theorem proves that integrating forms over smooth chains yields an isomorphism with real singular cohomology, showing that smooth calculus detects purely topological invariants.',
      },
    ],
  },
};

export default STAGE_6_SYLLABI_PART_A;
