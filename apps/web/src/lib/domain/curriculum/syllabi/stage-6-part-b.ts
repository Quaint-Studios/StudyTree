/**
 * Authored Open Syllabus entries for planned Stage 6 (Graduate & Beyond) Mathematics courses
 * spanning geometry, topology, dynamics, probability, logic, and mathematical physics.
 */

import type { MathCourseSyllabus } from '#lib/domain/curriculum/syllabi/types.ts';

export const STAGE_6_SYLLABI_PART_B: Readonly<Record<string, MathCourseSyllabus>> = {
  'algebraic-geometry': {
    courseSlug: 'algebraic-geometry',
    updatedAt: '2026-12-21',
    seoTitle: 'Algebraic Geometry: Graduate Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Algebraic Geometry syllabus: varieties, sheaves, schemes Spec(A), quasi-coherent modules, divisors, Cech cohomology, and Riemann-Roch.',
    excerpt:
      'Algebraic geometry recasts polynomial zero sets as geometric spaces equipped with rings of local functions, moving from classical varieties to Grothendieck schemes. This syllabus develops sheaf theory, affine and projective schemes, divisors, and sheaf cohomology through Serre duality and Riemann-Roch for smooth curves.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Classical affine and projective varieties',
        description:
          'Connect polynomial ideals and zero loci via Hilbert Nullstellensatz, coordinate rings, Zariski topology, rational maps, and morphisms of affine and projective varieties.',
      },
      {
        unitNumber: 2,
        title: 'Presheaves, sheaves, and stalks',
        description:
          'Formalize local-to-global data through presheaves, sheaf gluing axioms, stalks at points, sheafification, and pushforward and pullback functors between ringed spaces.',
      },
      {
        unitNumber: 3,
        title: 'Affine schemes and general schemes',
        description:
          'Construct the prime spectrum $\\operatorname{Spec}(A)$ with its structure sheaf $\\mathcal{O}_X$, track nilpotent and generic points, and glue affine charts into general schemes and fiber products.',
      },
      {
        unitNumber: 4,
        title: 'Structural properties of schemes and morphisms',
        description:
          'Distinguish reduced, integral, normal, finite-type, separated, and proper schemes using valuative criteria and diagonal immersions.',
      },
      {
        unitNumber: 5,
        title: 'Quasi-coherent sheaves, line bundles, and divisors',
        description:
          'Relate modules over rings to quasi-coherent and coherent $\\mathcal{O}_X$-modules, classify invertible sheaves in the Picard group $\\operatorname{Pic}(X)$, and compare Weil and Cartier divisors.',
      },
      {
        unitNumber: 6,
        title: 'Sheaf cohomology, Serre duality, and Riemann-Roch',
        description:
          'Compute derived functor and Cech cohomology on projective spaces, apply Serre duality, and use the Riemann-Roch theorem to analyze linear systems on smooth projective curves.',
      },
    ],
    milestones: [
      'Constructs morphisms of schemes by gluing local ring homomorphisms and verifies separatedness, properness, and normality.',
      'Computes Cech cohomology groups of twisting sheaves $\\mathcal{O}(d)$ on projective space and identifies where Cech and derived cohomology coincide.',
      'Compares Weil and Cartier divisors on smooth and singular varieties and computes Picard groups of projective spaces and curves.',
      'Applies the Riemann-Roch theorem and Serre duality to determine dimensions of global sections and classify low-genus smooth algebraic curves.',
    ],
    misconceptions: [
      {
        title: 'Treating a scheme as only its underlying set of points',
        explanation:
          'Two schemes can share the exact same underlying topological space while carrying different infinitesimal geometry in the structure sheaf $\\mathcal{O}_X$. Comparing $\\operatorname{Spec}(k[x]/(x))$ with $\\operatorname{Spec}(k[x]/(x^2))$ shows a single point in both cases, yet the second retains a nonzero nilpotent encoding a first-order tangent vector.',
      },
      {
        title: 'Assuming Cech cohomology always equals derived sheaf cohomology',
        explanation:
          'Cech cohomology relative to an open cover matches derived functor cohomology only under specific geometric hypotheses. By Leray and Serre theorems, agreement holds for quasi-coherent sheaves on separated, quasicompact schemes covered by affine opens, not for arbitrary spaces or sheaves.',
      },
      {
        title: 'Assuming Weil divisors and Cartier divisors always coincide',
        explanation:
          'Weil divisors are formal integer combinations of codimension-one subvarieties, whereas Cartier divisors are locally cut out by a single rational function. On a singular non-factorial variety such as the quadratic cone $xy = z^2$, a ruling line is a Weil divisor that fails to be locally principal and therefore is not Cartier.',
      },
      {
        title: 'Skipping the uniqueness and gluing checks between presheaves and sheaves',
        explanation:
          'Defining sections on each open set with restriction maps only produces a presheaf; a constant or bounded-function presheaf can fail to glue compatible local sections globally. Verifying both the identity axiom and the gluing axiom on open covers is essential before computing cohomology.',
      },
    ],
    faqs: [
      {
        question: 'Why does graduate algebraic geometry replace classical varieties with schemes?',
        answer:
          'Classical varieties over algebraically closed fields lose track of intersection multiplicities, arithmetic over $\\mathbb{Z}$ or finite fields, and infinitesimal deformations. Schemes keep nilpotents in the structure sheaf and allow arbitrary commutative rings as base rings, unifying complex geometry and number theory.',
      },
      {
        question: 'What is the geometric meaning of a generic point in Spec(A)?',
        answer:
          'In an irreducible affine scheme $\\operatorname{Spec}(A)$ for an integral domain $A$, the zero ideal is a prime ideal whose closure is the entire space. Its residue field is the fraction field of $A$, capturing properties that hold on a dense Zariski-open subset.',
      },
      {
        question:
          'How much commutative algebra and homological algebra are needed for scheme theory?',
        answer:
          'Fluency with localization, primary decomposition, Noetherian rings, tensor products, exact sequences, and derived functors makes schemes far clearer. Without localization and $\\operatorname{Ext}$ or $\\operatorname{Tor}$ machinery, the definitions of stalks, structure sheaves, and sheaf cohomology feel opaque.',
      },
      {
        question:
          'How does the Riemann-Roch theorem connect divisors to global sections on a curve?',
        answer:
          'For a smooth projective curve of genus $g$ and a divisor $D$, Riemann-Roch relates $\\dim H^0(X, \\mathcal{O}(D)) - \\dim H^0(X, \\mathcal{O}(K - D))$ to $\\deg(D) + 1 - g$, where $K$ is the canonical divisor. This turns geometric questions about meromorphic functions with prescribed poles into explicit dimension calculations.',
      },
    ],
  },
  'arithmetic-geometry': {
    courseSlug: 'arithmetic-geometry',
    updatedAt: '2026-12-21',
    seoTitle: 'Arithmetic Geometry: Graduate Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Arithmetic Geometry syllabus: elliptic curves, Mordell-Weil theorem, Selmer groups, Weil conjectures, modularity, and the BSD conjecture.',
    excerpt:
      'Arithmetic geometry applies scheme theory and algebraic number theory to solve polynomial equations over rational, $p$-adic, and finite fields. This syllabus progresses from elliptic curves and Mordell-Weil descent to the Weil conjectures, Galois representations, modularity, and the Birch and Swinnerton-Dyer conjecture.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Diophantine geometry over global, local, and finite fields',
        description:
          'Study rational points on algebraic varieties across $\\mathbb{Q}$, $p$-adic completions $\\mathbb{Q}_p$, and finite fields $\\mathbb{F}_q$, contrasting local solubility with global obstructions.',
      },
      {
        unitNumber: 2,
        title: 'Elliptic curves, isogenies, and the Tate module',
        description:
          'Analyze Weierstrass models, discriminants, the chord-and-tangent group law, endomorphism rings, torsion subgroups, and $\\ell$-adic Tate modules $T_{\\ell}(E)$.',
      },
      {
        unitNumber: 3,
        title: 'Canonical heights and the Mordell-Weil theorem',
        description:
          'Prove finite generation of $E(\\mathbb{Q})$ by combining the weak Mordell-Weil theorem via Kummer theory with the quadratic Neron-Tate canonical height.',
      },
      {
        unitNumber: 4,
        title: 'Selmer groups, Tate-Shafarevich groups, and descent',
        description:
          'Measure local-to-global obstructions using Galois cohomology, construct 2-descent exact sequences, and analyze the Selmer group $\\operatorname{Sel}^{(2)}(E)$ and $\\operatorname{Sha}(E/\\mathbb{Q})$.',
      },
      {
        unitNumber: 5,
        title: 'Zeta functions of varieties and the Weil conjectures',
        description:
          'Formulate Hasse-Weil zeta functions over finite fields and examine rationality, the functional equation, Betti numbers, and Deligne theorem on the Riemann hypothesis analogue.',
      },
      {
        unitNumber: 6,
        title: 'Modularity, Galois representations, and the BSD conjecture',
        description:
          'Connect elliptic curves over $\\mathbb{Q}$ to weight-2 modular forms via Galois representations, trace the structure of the modularity theorem, and study $L$-functions in the BSD conjecture.',
      },
    ],
    milestones: [
      'Verifies nonsingularity of Weierstrass models via the discriminant, computes chord-and-tangent addition, and classifies torsion points using Mazur theorem.',
      'Executes explicit 2-descent calculations to bound Mordell-Weil ranks and evaluates naive and canonical Neron-Tate heights on rational points.',
      'Computes point counts and Hasse-Weil zeta functions for curves over finite fields $\\mathbb{F}_q$ and checks Weil bounds.',
      'Calculates local Euler factors at primes of good and bad reduction to assemble the Hasse-Weil $L$-function in the BSD framework.',
    ],
    misconceptions: [
      {
        title: 'Forgetting to reflect the third collinear point in elliptic curve addition',
        explanation:
          'On a short Weierstrass curve $y^2 = x^3 + Ax + B$, the third intersection $R$ of the line through $P$ and $Q$ satisfies $P + Q + R = O$, not $P + Q = R$. Reflecting $R$ across the $x$-axis produces $P + Q = -R$ and preserves associativity with the point at infinity as identity.',
      },
      {
        title: 'Assuming local solutions everywhere imply a global rational solution',
        explanation:
          'While the Hasse-Minkowski theorem guarantees the local-global principle for quadratic forms, higher-degree equations can fail it. Selmer cubic $3x^3 + 4y^3 + 5z^3 = 0$ has nontrivial solutions over $\\mathbb{R}$ and every $p$-adic field $\\mathbb{Q}_p$, yet possesses no nonzero solution in $\\mathbb{Q}$.',
      },
      {
        title:
          'Treating finiteness of the Tate-Shafarevich group Sha(E/Q) as already proved in general',
        explanation:
          'The group $\\operatorname{Sha}(E/\\mathbb{Q})$ measures failures of the local-global principle for homogeneous spaces of an elliptic curve, and its finiteness is essential for descent algorithms to terminate unconditionally. In general, finiteness of $\\operatorname{Sha}$ remains a major open conjecture, proved only in special cases such as analytic rank at most 1.',
      },
    ],
    faqs: [
      {
        question: 'Why are elliptic curves central to modern arithmetic geometry?',
        answer:
          'Genus-0 curves have simple rational point sets, and curves of genus at least 2 have only finitely many rational points by Faltings theorem. Genus-1 elliptic curves sit right on the boundary: they carry an abelian group law on their rational points whose rank is deep, subtle, and tightly tied to modular forms and $L$-functions.',
      },
      {
        question: 'What role does the Selmer group play in computing Mordell-Weil rank?',
        answer:
          'The weak Mordell-Weil group $E(\\mathbb{Q})/nE(\\mathbb{Q})$ sits inside the computable finite Selmer group $\\operatorname{Sel}^{(n)}(E)$, with quotient equal to the $n$-torsion of $\\operatorname{Sha}(E/\\mathbb{Q})$. Computing the Selmer group gives an explicit upper bound on the rank, and any gap between the upper bound and known independent points reflects nontrivial elements of $\\operatorname{Sha}$.',
      },
      {
        question:
          'What do the Weil conjectures say about counting points on varieties over finite fields?',
        answer:
          'They link the number of solutions over $\\mathbb{F}_{q^m}$ to the topology of the corresponding complex variety via a generating series called the zeta function. The zeta function is a rational function whose reciprocal zeros and poles have sharply constrained absolute values governed by Deligne theorem.',
      },
      {
        question: 'How does the Birch and Swinnerton-Dyer conjecture link algebra and analysis?',
        answer:
          'BSD predicts that the algebraic rank of the finitely generated group $E(\\mathbb{Q})$ equals the order of vanishing of the analytic Hasse-Weil $L$-function $L(E, s)$ at $s = 1$. Its refined formula also relates the leading Taylor coefficient to the regulator, torsion size, real period, Tamagawa numbers, and the order of $\\operatorname{Sha}(E/\\mathbb{Q})$.',
      },
    ],
  },
  'geometric-group-theory': {
    courseSlug: 'geometric-group-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Geometric Group Theory: Graduate Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Geometric Group Theory syllabus: Cayley graphs, quasi-isometry, Svarc-Milnor, Gromov hyperbolic groups, CAT(0) spaces, and Bass-Serre theory.',
    excerpt:
      'Geometric group theory treats finitely generated infinite groups as metric spaces, translating algebraic questions about presentations and subgroups into large-scale geometry. This syllabus covers Cayley graphs, quasi-isometry invariants, Gromov hyperbolicity, $\\mathrm{CAT}(0)$ non-positive curvature, Bass-Serre actions on trees, and ends of groups.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Group presentations, word metrics, and Cayley graphs',
        description:
          'Turn finitely generated groups into geodesic metric spaces using word metrics, Cayley graphs, and two-dimensional presentation complexes.',
      },
      {
        unitNumber: 2,
        title: 'Quasi-isometry, Svarc-Milnor lemma, and group growth',
        description:
          'Compare spaces up to coarse distortion via quasi-isometries, apply the Svarc-Milnor lemma to geometric group actions, and classify polynomial, intermediate, and exponential growth.',
      },
      {
        unitNumber: 3,
        title: 'Gromov delta-hyperbolic spaces and groups',
        description:
          'Analyze coarse negative curvature through $\\delta$-thin geodesic triangles, visual boundaries, quasi-geodesic stability, and linear-time solutions to the word problem.',
      },
      {
        unitNumber: 4,
        title: 'CAT(0) spaces and non-positive curvature',
        description:
          'Define $\\mathrm{CAT}(0)$ comparison triangles, establish unique geodesics and contractibility via the Cartan-Hadamard theorem, and study cubical and Euclidean examples.',
      },
      {
        unitNumber: 5,
        title: 'Bass-Serre theory and groups acting on trees',
        description:
          'Decompose groups acting without inversions on simplicial trees into graphs of groups, recovering free products with amalgamation and HNN extensions.',
      },
      {
        unitNumber: 6,
        title: 'Ends of groups, Stallings splitting, and mapping class groups',
        description:
          'Count the topological ends of Cayley graphs, interpret Stallings splitting theorem for multi-ended groups, and introduce surface mapping class groups.',
      },
    ],
    milestones: [
      'Constructs Cayley graphs and proves quasi-isometries between finitely generated groups and universal covers using the Svarc-Milnor lemma.',
      'Tests $\\delta$-hyperbolicity on Cayley graphs and distinguishes hyperbolic groups from flat higher-rank lattices like $\\mathbb{Z}^2$.',
      'Applies Bass-Serre theory to recover amalgamated free products and HNN extensions from group actions on trees.',
      'Computes growth functions and numbers of ends to distinguish infinite groups up to quasi-isometry.',
    ],
    misconceptions: [
      {
        title: 'Thinking the choice of finite generating set changes large-scale group geometry',
        explanation:
          'Switching finite generating sets changes local edges and exact distances in the Cayley graph, which can make two graphs look unrelated up close. However, the identity map between the two word metrics is always a bi-Lipschitz quasi-isometry, so all coarse invariants remain unchanged.',
      },
      {
        title: 'Assuming Z^2 is Gromov hyperbolic because its Cayley graph is infinite',
        explanation:
          'Having an infinite Cayley graph does not imply coarse negative curvature. In the flat grid of $\\mathbb{Z}^2$, large right geodesic triangles have midpoints arbitrarily far from the union of the other two sides, violating the $\\delta$-thin triangle condition for every finite $\\delta$.',
      },
      {
        title: 'Conflating an amalgamated free product A *_C B with a direct product A x B',
        explanation:
          'In a direct product $A \\times B$, every element of $A$ commutes with every element of $B$. In an amalgamated free product $A \\ast_C B$, elements of $A$ and $B$ do not commute unless forced by relations inside the shared subgroup $C$, creating rich tree-like branching in the Cayley graph.',
      },
    ],
    faqs: [
      {
        question:
          'Why is quasi-isometry the right notion of equivalence in geometric group theory?',
        answer:
          'Exact isometry depends on picking a specific generating set for a group, which is an arbitrary choice. Quasi-isometry ignores bounded local details while preserving large-scale features such as growth type, number of ends, and Gromov hyperbolicity across all finite generating sets.',
      },
      {
        question: 'What does the Svarc-Milnor lemma actually buy you in practice?',
        answer:
          'Whenever a group acts properly and cocompactly by isometries on a proper geodesic metric space, the lemma proves the group is finitely generated and quasi-isometric to that space. For example, the fundamental group of a closed hyperbolic surface is immediately quasi-isometric to the hyperbolic plane $\\mathbb{H}^2$.',
      },
      {
        question: 'How do Gromov hyperbolic groups differ from CAT(0) groups?',
        answer:
          'Gromov hyperbolicity is a coarse negative-curvature condition invariant under quasi-isometry, whereas $\\mathrm{CAT}(0)$ is a sharper local-and-global non-positive-curvature condition that includes flat Euclidean flats like $\\mathbb{Z}^2$. Every $\\mathrm{CAT}(0)$ group with no embedded flat planes is hyperbolic, while hyperbolic groups need not admit a known $\\mathrm{CAT}(0)$ action.',
      },
      {
        question: 'Why does Bass-Serre theory focus specifically on group actions on trees?',
        answer:
          'A group acts freely on a tree if and only if it is a free group, and allowing nontrivial edge and vertex stabilizers generalizes that correspondence to graphs of groups. This turns algebraic splittings over subgroups into concrete geometric actions with fixed vertices or hyperbolic translation axes.',
      },
    ],
  },
  'low-dimensional-topology': {
    courseSlug: 'low-dimensional-topology',
    updatedAt: '2026-12-21',
    seoTitle: 'Low-Dimensional Topology & Knots Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Low-Dimensional Topology syllabus: Reidemeister moves, Jones polynomials, Heegaard splittings, Dehn surgery, geometrization, and 4-manifolds.',
    excerpt:
      'Dimensions 2, 3, and 4 exhibit topological phenomena that vanish in higher dimensions, from knotted circles in 3-space to exotic smooth structures on $\\mathbb{R}^4$. This syllabus develops knot invariants, Heegaard splittings, Dehn surgery, incompressible surfaces, Thurston geometrization, and introductory Kirby calculus.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Knots, links, Reidemeister moves, and Seifert surfaces',
        description:
          'Represent knots and links by planar diagrams modulo Reidemeister moves, construct oriented Seifert surfaces via Seifert algorithm, and define knot genus and crossing number.',
      },
      {
        unitNumber: 2,
        title: 'Polynomial knot invariants and Khovanov homology',
        description:
          'Compute the Alexander polynomial, Kauffman bracket, Jones polynomial, and HOMFLY-PT skein invariants, and introduce categorification through Khovanov homology.',
      },
      {
        unitNumber: 3,
        title: '3-Manifolds, Heegaard splittings, and Dehn surgery',
        description:
          'Decompose closed 3-manifolds into handlebodies via Heegaard diagrams and construct arbitrary closed orientable 3-manifolds by rational Dehn surgery using the Lickorish-Wallace theorem.',
      },
      {
        unitNumber: 4,
        title: 'Incompressible surfaces and JSJ torus decomposition',
        description:
          'Apply the Loop and Sphere theorems of Papakyriakopoulos to cut 3-manifolds along essential spheres and tori, yielding prime and JSJ decompositions.',
      },
      {
        unitNumber: 5,
        title: 'Thurston geometrization and the eight 3D geometries',
        description:
          'Survey the eight Thurston model geometries, focusing on hyperbolic 3-manifolds, Mostow rigidity, and how Perelman Ricci flow completed geometrization and the Poincare conjecture.',
      },
      {
        unitNumber: 6,
        title: '4-Manifold handlebodies, Kirby calculus, and exotic R^4',
        description:
          'Describe smooth 4-manifolds via framed link diagrams and Kirby handle slides, compute intersection forms, and contrast topological classification with exotic smooth structures on $\\mathbb{R}^4$.',
      },
    ],
    milestones: [
      'Determines Kauffman brackets, Alexander polynomials, and Jones polynomials of knots from skein trees and crossing signs.',
      'Reads Heegaard diagrams and computes fundamental groups and homology of 3-manifolds built by $p/q$ Dehn surgery on knots and links.',
      'Decomposes 3-manifolds along essential spheres and tori and identifies their Thurston geometric pieces.',
      'Tracks handle slides and blowups in Kirby calculus diagrams to recognize diffeomorphic 4-manifold handlebodies.',
    ],
    misconceptions: [
      {
        title: 'Judging two knots distinct because their planar diagrams look unrelated',
        explanation:
          'A single knot admits infinitely many projections with arbitrarily many crossings, including heavily tangled diagrams of the unknot. Distinguishing knots requires Reidemeister-invariant quantities such as knot group representations, Seifert genus, or polynomial invariants.',
      },
      {
        title: 'Assuming the Alexander polynomial detects knot chirality',
        explanation:
          'Because the Alexander polynomial is symmetric under mirror reflection, left-handed and right-handed trefoils both give $\\Delta(t) = t - 1 + t^{-1}$. Detecting chirality requires sensitive invariants such as the Jones polynomial, which swaps $q$ with $q^{-1}$ under reflection.',
      },
      {
        title: 'Equating homology spheres with the standard 3-sphere S^3',
        explanation:
          'Matching all homology groups of $S^3$ does not force a 3-manifold to be homeomorphic to $S^3$. The Poincare homology sphere has trivial first homology, yet its fundamental group is the non-abelian binary icosahedral group of order 120.',
      },
      {
        title: 'Omitting framing slopes when specifying Dehn surgery',
        explanation:
          'Removing a tubular neighborhood of a knot and gluing back a solid torus depends critically on the meridian-to-longitude slope $p/q$. Different framings on the exact same knot can produce lens spaces, homology spheres, or hyperbolic manifolds.',
      },
    ],
    faqs: [
      {
        question:
          'Why do dimensions 3 and 4 behave so differently from higher-dimensional manifolds?',
        answer:
          'In dimensions 5 and higher, there is enough room to perform the Whitney trick and unlink intersecting 2-disks cleanly, enabling algebraic surgery classification. In dimensions 3 and 4, self-intersections cannot be freely pushed apart, creating intricate knot phenomena and exotic smooth structures.',
      },
      {
        question: 'What does Khovanov homology add beyond the Jones polynomial?',
        answer:
          'Khovanov homology assigns a bigraded chain complex to a knot diagram whose graded Euler characteristic recovers the Jones polynomial. It is strictly stronger than the Jones polynomial, is functorial under link cobordisms, and yields Rasmussen slice-genus invariant.',
      },
      {
        question: 'How does Dehn surgery connect knot theory to 3-manifold topology?',
        answer:
          'By the Lickorish-Wallace theorem, every closed connected orientable 3-manifold can be obtained by integer Dehn surgery along some link in the 3-sphere. This allows 3-manifold classification and invariants to be studied directly through framed link diagrams and Kirby moves.',
      },
      {
        question: 'What is an exotic R^4 in smooth 4-manifold topology?',
        answer:
          'An exotic $\\mathbb{R}^4$ is a smooth manifold that is homeomorphic to standard Euclidean 4-space yet not diffeomorphic to it. Dimension 4 is the unique Euclidean dimension where exotic smooth structures exist, and in fact there are uncountably many pairwise non-diffeomorphic smooth structures on $\\mathbb{R}^4$.',
      },
    ],
  },
  'symplectic-geometry': {
    courseSlug: 'symplectic-geometry',
    updatedAt: '2026-12-21',
    seoTitle: 'Symplectic Geometry: Graduate Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Symplectic Geometry syllabus: symplectic forms, Darboux theorem, Lagrangian submanifolds, Hamiltonian flows, moment maps, and non-squeezing.',
    excerpt:
      'Symplectic geometry equips even-dimensional smooth manifolds with a closed, non-degenerate 2-form, providing the intrinsic arena of Hamiltonian mechanics and global symplectic topology. This syllabus moves from Darboux theorem and Lagrangian submanifolds through symplectic reduction and Kahler geometry to pseudoholomorphic curves and Gromov non-squeezing.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Symplectic linear algebra and symplectic manifolds',
        description:
          'Classify non-degenerate skew-symmetric bilinear forms, build canonical cotangent bundle forms, and verify closedness and non-degeneracy on symplectic manifolds $(M, \\omega)$.',
      },
      {
        unitNumber: 2,
        title: 'Darboux theorem, Moser trick, and Lagrangian submanifolds',
        description:
          'Prove local normal forms via Moser path method and study isotropic, coisotropic, and half-dimensional Lagrangian submanifolds together with Weinstein neighborhood theorems.',
      },
      {
        unitNumber: 3,
        title: 'Hamiltonian vector fields, Poisson brackets, and integrability',
        description:
          'Generate symplectic flows from smooth Hamiltonians, compute Poisson brackets, and derive action-angle coordinates on invariant tori via the Liouville-Arnold theorem.',
      },
      {
        unitNumber: 4,
        title: 'Hamiltonian group actions, moment maps, and reduction',
        description:
          'Encode Lie group symmetries through equivariant moment maps $\\mu: M \\to \\mathfrak{g}^*$ and construct reduced phase spaces via Marsden-Weinstein-Meyer symplectic reduction.',
      },
      {
        unitNumber: 5,
        title: 'Almost complex structures and Kahler geometry',
        description:
          'Pair a symplectic form $\\omega$ with a compatible almost complex structure $J$ to obtain a Riemannian metric $g(u, v) = \\omega(u, Jv)$, introducing Kahler manifolds and complex projective space.',
      },
      {
        unitNumber: 6,
        title: 'Pseudoholomorphic curves, non-squeezing, and Floer basics',
        description:
          'Explore Gromov $J$-holomorphic curves, prove the symplectic non-squeezing rigidity barrier, and survey Hamiltonian Floer homology and the Arnold conjecture.',
      },
    ],
    milestones: [
      'Applies Moser deformation trick to prove Darboux theorem and local stability of symplectic forms on compact manifolds.',
      'Constructs Hamiltonian vector fields, verifies conserved quantities in involution, and identifies Lagrangian submanifolds in cotangent bundles.',
      'Computes equivariant moment maps for circle and Lie group actions and executes Marsden-Weinstein symplectic reduction.',
      'Contrasts volume-preserving maps with symplectic embeddings using Gromov non-squeezing theorem and $J$-holomorphic curves.',
    ],
    misconceptions: [
      {
        title: 'Searching for local curvature invariants in symplectic geometry',
        explanation:
          'Unlike Riemannian metrics, whose sectional curvature distinguishes local neighborhoods, Darboux theorem guarantees that every $2n$-dimensional symplectic manifold is locally symplectomorphic to standard $(\\mathbb{R}^{2n}, \\sum dp_i \\wedge dq_i)$. All nontrivial symplectic invariants are inherently global.',
      },
      {
        title: 'Treating volume-preserving diffeomorphisms as symplectic in dimension 4 or higher',
        explanation:
          'In dimension 2, preserving area is equivalent to preserving the symplectic 2-form, so the two notions coincide. Starting in dimension 4, Gromov non-squeezing theorem proves that a ball of radius $R$ cannot symplectically embed into a thin cylinder of radius $r < R$, even though volume-preserving maps do so easily.',
      },
      {
        title: 'Assuming moment maps are always linear or invariant under non-abelian actions',
        explanation:
          'For a circle action, a moment map is an invariant real-valued Hamiltonian, which can mislead learners into expecting invariance for every Lie group. For non-abelian Lie groups, the moment map takes values in the dual Lie algebra $\\mathfrak{g}^*$ and must be equivariant with respect to the coadjoint action.',
      },
      {
        title: 'Checking only isotropic vanishing without verifying Lagrangian half-dimension',
        explanation:
          'A submanifold on which the symplectic form pulls back to zero is merely isotropic and can have dimension anywhere from $0$ to $n$ in a $2n$-manifold. A Lagrangian submanifold requires both vanishing pullback and exact maximal dimension $\\dim(L) = \\frac{1}{2}\\dim(M)$.',
      },
    ],
    faqs: [
      {
        question: 'Why are symplectic manifolds always even-dimensional?',
        answer:
          'A symplectic form is a non-degenerate skew-symmetric 2-form on each tangent space. Over the real numbers, an odd-by-odd skew-symmetric matrix always has determinant zero, so non-degeneracy is possible only when the manifold dimension is $2n$.',
      },
      {
        question: 'What makes Lagrangian submanifolds central to symplectic geometry?',
        answer:
          'Lagrangian submanifolds are maximal subspaces where the symplectic form vanishes, and graphs of symplectomorphisms are Lagrangian in the product manifold. Fixed points of Hamiltonian flows correspond to intersections of Lagrangian submanifolds, which is the starting point of Floer theory.',
      },
      {
        question: 'How does Marsden-Weinstein symplectic reduction simplify mechanical systems?',
        answer:
          'When a Lie group acts symmetrically with moment map $\\mu$, Noether theorem keeps trajectories inside a level set $\\mu^{-1}(c)$. Quotienting that level set by the isotropy subgroup removes redundant symmetry degrees of freedom and leaves a smaller, still symplectic reduced phase space.',
      },
      {
        question: 'What is the geometric content of Gromov non-squeezing theorem?',
        answer:
          'Non-squeezing proves that a symplectic embedding of a $2n$-dimensional ball of radius $R$ into a cylinder $B^2(r) \\times \\mathbb{R}^{2n-2}$ exists only if $r \\ge R$. It showed that symplectic geometry possesses genuine global rigidity far stricter than Liouville volume preservation.',
      },
    ],
  },
  'riemannian-geometry': {
    courseSlug: 'riemannian-geometry',
    updatedAt: '2026-12-21',
    seoTitle: 'Riemannian Geometry: Graduate Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Riemannian Geometry syllabus: Levi-Civita connection, geodesics, Hopf-Rinow, curvature tensors, Jacobi fields, and comparison theorems.',
    excerpt:
      'Riemannian geometry introduces inner products on tangent spaces so smooth manifolds acquire lengths, angles, shortest paths, and intrinsic curvature. This syllabus builds from the Levi-Civita connection and constant-curvature model spaces to geodesics, curvature tensors, Jacobi fields, and global comparison theorems.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Riemannian metrics, Levi-Civita connection, and model spaces',
        description:
          'Define Riemannian metrics $g$, prove the Fundamental Theorem of Riemannian Geometry for the unique torsion-free metric-compatible Levi-Civita connection, and construct $\\mathbb{R}^n$, $S^n$, and hyperbolic models $\\mathbb{H}^n$.',
      },
      {
        unitNumber: 2,
        title: 'Geodesics, exponential map, and Hopf-Rinow completeness',
        description:
          'Derive the geodesic equation, build geodesic normal coordinates via $\\exp_p$, compute geodesics on spheres and hyperbolic planes, and prove the Hopf-Rinow equivalence of metric and geodesic completeness.',
      },
      {
        unitNumber: 3,
        title: 'Riemann, sectional, Ricci, and scalar curvature',
        description:
          'Construct the Riemann curvature tensor $R(X, Y)Z$, verify its algebraic and Bianchi symmetries, contract it to Ricci and scalar curvature, and evaluate sectional curvature on $\\mathbb{R}^n$, $S^n$, and $\\mathbb{H}^n$.',
      },
      {
        unitNumber: 4,
        title: 'Energy variations, Jacobi fields, and conjugate points',
        description:
          'Compute the first and second variation formulas for arc length and energy, solve the Jacobi equation for geodesic deviation, and locate conjugate points where geodesics stop minimizing.',
      },
      {
        unitNumber: 5,
        title: 'Global curvature theorems: Bonnet-Myers, Cartan-Hadamard, Synge',
        description:
          'Link local curvature bounds to global topology by bounding diameter and fundamental group under positive Ricci curvature and proving universal covers are diffeomorphic to $\\mathbb{R}^n$ under non-positive sectional curvature.',
      },
      {
        unitNumber: 6,
        title: 'Comparison geometry and constant-curvature space forms',
        description:
          'Apply Rauch index comparison and Bishop-Gromov volume comparison to control metric growth, and classify complete constant-curvature space forms via the Killing-Hopf theorem.',
      },
    ],
    milestones: [
      'Computes Christoffel symbols, geodesics, and sectional, Ricci, and scalar curvatures on standard model spaces $\\mathbb{R}^n$, $S^n$, and $\\mathbb{H}^n$.',
      'Solves the Jacobi equation along geodesics to identify conjugate points and test local versus global length minimization.',
      'Applies Bonnet-Myers, Cartan-Hadamard, and Synge theorems to deduce topological restrictions from curvature sign.',
      'Uses Bishop-Gromov volume comparison and Killing-Hopf classification to analyze global geometry of complete manifolds.',
    ],
    misconceptions: [
      {
        title: 'Treating Christoffel symbols as components of a tensor',
        explanation:
          'Christoffel symbols transform with an inhomogeneous second-derivative term under coordinate changes rather than linearly like tensors. At any single point $p$, geodesic normal coordinates make all Christoffel symbols vanish simultaneously even when curvature is nonzero.',
      },
      {
        title: 'Mixing up sign conventions in the Riemann curvature tensor',
        explanation:
          'Different textbooks define $R(X, Y)Z$ with opposite signs, which flips whether sectional curvature is written with $\\langle R(X, Y)Y, X \\rangle$ or $\\langle R(X, Y)X, Y \\rangle$. Checking that the unit sphere $S^n$ evaluates to sectional curvature $+1$ immediately locks in a consistent sign convention.',
      },
      {
        title: 'Assuming an unbounded manifold is automatically geodesically complete',
        explanation:
          'By the Hopf-Rinow theorem, geodesic completeness requires every geodesic to extend for all real parameter time $t \\in (-\\infty, \\infty)$. Removing a single origin point from $\\mathbb{R}^n$ leaves an unbounded manifold where radial geodesics crash into the missing point in finite time.',
      },
      {
        title: 'Thinking every geodesic minimizes distance between its endpoints',
        explanation:
          'Geodesics are critical points of the energy functional, so they are always locally length-minimizing on sufficiently short segments, not necessarily globally. On a sphere, traveling more than halfway around a great circle passes the antipodal conjugate point and ceases to be shortest.',
      },
    ],
    faqs: [
      {
        question: 'How are sectional, Ricci, and scalar curvature related in Riemannian geometry?',
        answer:
          'Sectional curvature assigns a real number to each 2-dimensional plane in a tangent space, generalizing Gaussian curvature of surfaces. Ricci curvature averages sectional curvatures over all planes containing a fixed tangent vector, and scalar curvature traces Ricci curvature across an orthonormal frame.',
      },
      {
        question: 'What does the Hopf-Rinow theorem prove about complete Riemannian manifolds?',
        answer:
          'For a connected Riemannian manifold, Hopf-Rinow proves that completeness as a metric space is equivalent to extending every geodesic for all real time, and equivalent to closed bounded sets being compact. It also guarantees that any two points can be joined by a minimizing geodesic.',
      },
      {
        question: 'Why do Jacobi fields detect when geodesics stop being shortest paths?',
        answer:
          'A Jacobi field measures the infinitesimal separation between a one-parameter family of nearby geodesics. When a nontrivial Jacobi field starting at zero vanishes again at a conjugate point, nearby geodesics refocus, allowing a shorter curve to bypass the geodesic via the second variation of energy.',
      },
      {
        question: 'How does Riemannian curvature constrain the global topology of a manifold?',
        answer:
          'Positive Ricci curvature forces geodesics to refocus, so Bonnet-Myers proves a complete manifold with Ricci curvature bounded below by a positive constant must be compact with finite fundamental group. Conversely, non-positive sectional curvature spreads geodesics apart, and Cartan-Hadamard shows the universal cover is diffeomorphic to $\\mathbb{R}^n$.',
      },
    ],
  },
  'dynamical-systems-ergodic-theory': {
    courseSlug: 'dynamical-systems-ergodic-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Dynamical Systems & Ergodic Theory Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Dynamical Systems and Ergodic Theory syllabus: Poincare recurrence, Birkhoff theorem, mixing, Smale horseshoe, and Kolmogorov-Sinai entropy.',
    excerpt:
      'Dynamical systems and ergodic theory study the long-term statistical and geometric evolution of iterated maps and continuous flows. This syllabus connects Poincare recurrence, Birkhoff and von Neumann ergodic theorems, topological and hyperbolic chaos, and Kolmogorov-Sinai metric entropy.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Measure-preserving systems and Poincare recurrence',
        description:
          'Define measure-preserving transformations on probability spaces $(X, \\mathcal{B}, \\mu, T)$, construct invariant measures via Krylov-Bogolyubov, and prove the Poincare Recurrence Theorem.',
      },
      {
        unitNumber: 2,
        title: 'Ergodicity, mixing, and the ergodic theorems',
        description:
          'Characterize ergodicity, weak mixing, and strong mixing, and prove both von Neumann $L^2$ mean ergodic theorem and Birkhoff pointwise ergodic theorem.',
      },
      {
        unitNumber: 3,
        title: 'Canonical models: rotations, shifts, Gauss map, and geodesic flows',
        description:
          'Analyze irrational circle rotations, Bernoulli and Markov shifts, continued fractions via the Gauss map, and geodesic flows on negatively curved surfaces.',
      },
      {
        unitNumber: 4,
        title: 'Topological dynamics, minimality, and topological entropy',
        description:
          'Study minimal sets, topological transitivity, shadowing of pseudo-orbits, and Bowen-Dinaburg topological entropy for continuous maps on compact metric spaces.',
      },
      {
        unitNumber: 5,
        title: 'Hyperbolic dynamics: Smale horseshoe and Anosov maps',
        description:
          'Encode chaotic dynamics with symbolic shifts on the Smale horseshoe Cantor set, analyze hyperbolic toral automorphisms, and study stable and unstable manifold foliations.',
      },
      {
        unitNumber: 6,
        title: 'Kolmogorov-Sinai entropy and the variational principle',
        description:
          'Define partition refinement and metric entropy, compute Kolmogorov-Sinai entropy for Bernoulli and Markov shifts, and prove the Shannon-McMillan-Breiman theorem.',
      },
    ],
    milestones: [
      'Verifies measure invariance and proves ergodicity of circle rotations and toral automorphisms using Fourier series.',
      'Distinguishes ergodicity, weak mixing, and strong mixing using spectral properties of the Koopman operator.',
      'Models hyperbolic invariant sets via symbolic dynamics on shift spaces and verifies structural stability of Anosov diffeomorphisms.',
      'Computes Kolmogorov-Sinai metric entropy for Markov shifts and links metric and topological entropy via the variational principle.',
    ],
    misconceptions: [
      {
        title: 'Assuming ergodicity means a single orbit hits every point in the space',
        explanation:
          'Ergodicity is an almost-everywhere measure-theoretic statement, not a pointwise guarantee for every initial condition. Even in an ergodic system, an orbit can miss uncountably many points as long as the omitted set has measure zero.',
      },
      {
        title: 'Equating ergodicity with mixing',
        explanation:
          'Every mixing transformation is ergodic, but the converse fails sharply. An irrational circle rotation is uniquely ergodic with dense orbits, yet it never mixes because it is a rigid isometry that preserves distances between subsets forever.',
      },
      {
        title: 'Assuming topological entropy and metric entropy are always equal',
        explanation:
          'Topological entropy counts exponential orbit complexity globally, whereas metric entropy depends on a chosen invariant probability measure $\\mu$. By the Variational Principle, topological entropy equals the supremum of metric entropies over all $T$-invariant Borel probability measures.',
      },
      {
        title: 'Inferring pointwise Birkhoff convergence from L^2 mean ergodic convergence',
        explanation:
          'Von Neumann mean ergodic theorem gives convergence of time averages in $L^2$ via orthogonal projection onto invariant functions, which does not automatically yield almost-everywhere pointwise convergence. Birkhoff pointwise theorem requires the deeper maximal ergodic inequality.',
      },
    ],
    faqs: [
      {
        question: 'What is the difference between Birkhoff and von Neumann ergodic theorems?',
        answer:
          'Von Neumann theorem proves that time averages of an $L^2$ observable converge in $L^2$ norm to its projection onto invariant functions, using Hilbert space geometry. Birkhoff theorem proves the stronger statement that time averages of an $L^1$ function converge pointwise almost everywhere, equaling the space integral when the system is ergodic.',
      },
      {
        question: 'Why is the Smale horseshoe a foundational example in chaotic dynamics?',
        answer:
          'By stretching, squeezing, and folding a square, the Smale horseshoe produces an invariant Cantor set whose dynamics are topologically conjugate to a two-sided shift on bi-infinite symbol sequences. It demonstrates that sensitive dependence, infinitely many periodic orbits, and dense orbits persist robustly under small smooth perturbations.',
      },
      {
        question: 'What does Kolmogorov-Sinai metric entropy measure in an ergodic system?',
        answer:
          'Metric entropy quantifies the average rate at which observing finite-partition outcomes reveals new information about an orbit per time step. Deterministic rigid maps like irrational rotations have zero entropy, whereas Bernoulli shifts have positive entropy equal to the Shannon entropy of their symbol distribution.',
      },
      {
        question:
          'How does Poincare recurrence avoid contradicting mixing or statistical equilibrium?',
        answer:
          'Poincare recurrence guarantees that almost every point in a positive-measure set returns infinitely often in a finite-measure space, not that the whole set returns coherently at the same time. In mixing systems, recurrence times vary widely across points and can be astronomically long, while coarse ensembles spread uniformly.',
      },
    ],
  },
  'measure-theoretic-probability': {
    courseSlug: 'measure-theoretic-probability',
    updatedAt: '2026-12-21',
    seoTitle: 'Measure-Theoretic Probability Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Measure-Theoretic Probability syllabus: conditional expectation, martingales, weak convergence, Markov chains, and concentration bounds.',
    excerpt:
      'Measure-theoretic probability grounds randomness in $\\sigma$-algebras, Radon-Nikodym conditional expectation, and martingale theory before extending to non-asymptotic high-dimensional concentration. This syllabus covers Borel-Cantelli, optional stopping, central limit theorems, Markov chains, and sub-Gaussian and random-matrix bounds.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Probability spaces, independence, and zero-one laws',
        description:
          'Formalize probability triples $(\\Omega, \\mathcal{F}, \\mathbb{P})$, independence of $\\sigma$-algebras, the first and second Borel-Cantelli lemmas, Kolmogorov zero-one law, and Kolmogorov extension theorem.',
      },
      {
        unitNumber: 2,
        title: 'Conditional expectation via Radon-Nikodym',
        description:
          'Define $\\mathbb{E}[X \\mid \\mathcal{G}]$ as a $\\mathcal{G}$-measurable Radon-Nikodym derivative, establish the tower property, $L^2$ orthogonal projection geometry, conditional Jensen inequality, and regular conditional distributions.',
      },
      {
        unitNumber: 3,
        title: 'Discrete-time martingales and stopping theorems',
        description:
          'Study filtrations, stopping times, Doob maximal and upcrossing inequalities, the Optional Stopping Theorem, and martingale convergence under $L^1$-boundedness and uniform integrability.',
      },
      {
        unitNumber: 4,
        title: 'Characteristic functions and weak convergence',
        description:
          'Analyze weak convergence via Portmanteau and Prokhorov tightness theorems, prove Levy continuity theorem, and establish the Lindeberg-Feller Central Limit Theorem.',
      },
      {
        unitNumber: 5,
        title: 'Discrete-time Markov chains and mixing times',
        description:
          'Classify recurrent and transient states, prove existence and uniqueness of stationary distributions, establish the Markov ergodic theorem, and bound convergence rates via mixing times.',
      },
      {
        unitNumber: 6,
        title: 'High-dimensional probability and concentration inequalities',
        description:
          'Compare sub-Gaussian and sub-exponential tails, derive Hoeffding, Bernstein, Azuma-Hoeffding, and McDiarmid inequalities, and apply $\\epsilon$-nets to non-asymptotic random-matrix norms.',
      },
    ],
    milestones: [
      'Constructs Radon-Nikodym conditional expectations on finite and continuous filtrations and verifies tower and $L^2$-projection identities.',
      'Applies Borel-Cantelli lemmas, Optional Stopping, and Levy continuity theorem while diagnosing dropped independence or uniform-integrability hypotheses.',
      'Proves strong laws, martingale convergence, and Lindeberg-Feller central limit theorems from first principles.',
      'Derives explicit Hoeffding, Bernstein, Azuma, and $\\epsilon$-net spectral-norm concentration bounds for high-dimensional random objects.',
    ],
    misconceptions: [
      {
        title: 'Assuming convergence in probability implies almost sure convergence',
        explanation:
          'Convergence in probability forces only some subsequence to converge almost surely, not the whole sequence. The typewriter sequence of indicator functions sweeping across shrinking subintervals of $[0, 1]$ converges to 0 in probability and in $L^1$ while oscillating between 0 and 1 at every single point.',
      },
      {
        title: 'Applying Optional Stopping to every almost-surely finite stopping time',
        explanation:
          'Without an integrability or boundedness hypothesis, stopping a martingale can change its expected value. A symmetric simple random walk stopped at the first hitting time $\\tau$ of $+1$ satisfies $\\tau < \\infty$ almost surely, yet $\\mathbb{E}[S_\\tau] = 1 \\ne 0 = \\mathbb{E}[S_0]$ because the stopped process fails uniform integrability.',
      },
      {
        title: 'Using Hoeffding sub-Gaussian tails for sub-exponential random variables',
        explanation:
          'Hoeffding inequality gives purely quadratic Gaussian tail decay for bounded or sub-Gaussian summands, which breaks down for squared Gaussians or chi-squared variables. Sub-exponential sums obey Bernstein inequality, showing Gaussian decay near the mean and linear exponential decay in the far tail.',
      },
      {
        title: 'Dropping independence in the Second Borel-Cantelli Lemma',
        explanation:
          'While the First Borel-Cantelli Lemma needs no independence to conclude $\\mathbb{P}(A_n \\text{ infinitely often}) = 0$ from a finite probability sum, the converse fails without independence. Taking identical events $A_n = A$ with $\\mathbb{P}(A) = \\frac{1}{2}$ yields a divergent sum while $\\mathbb{P}(A_n \\text{ infinitely often}) = \\frac{1}{2}$ instead of 1.',
      },
    ],
    faqs: [
      {
        question:
          'Why does graduate probability define conditional expectation via the Radon-Nikodym theorem?',
        answer:
          'Elementary conditioning on an event $B$ divides by $\\mathbb{P}(B)$, which breaks down whenever conditioning on a continuous random variable taking a specific value of probability zero. The Radon-Nikodym definition defines $\\mathbb{E}[X \\mid \\mathcal{G}]$ cleanly as a $\\mathcal{G}$-measurable random variable whose integral matches $X$ on every event in the $\\sigma$-algebra $\\mathcal{G}$.',
      },
      {
        question:
          'When does uniform integrability matter for martingale convergence and optional stopping?',
        answer:
          'An $L^1$-bounded martingale converges almost surely to a limit $M_\\infty$, but $L^1$ convergence and the closing relation $M_n = \\mathbb{E}[M_\\infty \\mid \\mathcal{F}_n]$ hold if and only if the martingale is uniformly integrable. Uniform integrability prevents probability mass from escaping to infinity along rare, extreme trajectories.',
      },
      {
        question:
          'How do non-asymptotic concentration inequalities differ from the Central Limit Theorem?',
        answer:
          'The Central Limit Theorem describes the limiting distribution as sample size $n \\to \\infty$ without giving explicit error guarantees at fixed finite $n$. Concentration inequalities like Hoeffding and Bernstein deliver exact exponential tail bounds valid for every finite sample size and dimension.',
      },
      {
        question: 'How are epsilon-nets used to bound the operator norm of a random matrix?',
        answer:
          'Maximizing $\\|Ax\\|$ over all unit vectors on a high-dimensional sphere involves uncountably many directions. Covering the sphere with a finite $\\epsilon$-net reduces the problem to a union bound over exponentially many fixed vectors, where sub-Gaussian concentration beats the net cardinality.',
      },
    ],
  },
  'stochastic-calculus': {
    courseSlug: 'stochastic-calculus',
    updatedAt: '2026-12-21',
    seoTitle: 'Stochastic Calculus & Processes Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Stochastic Calculus syllabus: Brownian motion, quadratic variation, Ito integral, Ito lemma, SDEs, Girsanov theorem, and Feynman-Kac PDEs.',
    excerpt:
      'Stochastic calculus extends integration and differential equations to nowhere-differentiable random paths driven by Brownian motion and continuous semimartingales. This syllabus develops Brownian quadratic variation, the Ito isometry, Ito lemma, strong and weak SDEs, Girsanov theorem, and the Feynman-Kac bridge to parabolic PDEs.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Continuous-time filtrations, stopping times, and Doob-Meyer',
        description:
          'Establish right-continuous filtrations $(\\mathcal{F}_t)$, continuous-time martingales and local martingales, stopping times, and the Doob-Meyer decomposition of submartingales.',
      },
      {
        unitNumber: 2,
        title: 'Brownian motion and quadratic variation',
        description:
          'Construct the Wiener process, prove sample-path continuity and almost-sure nowhere differentiability, and show that Brownian paths have infinite total variation yet deterministic quadratic variation $[B]_t = t$.',
      },
      {
        unitNumber: 3,
        title: 'The Ito isometry and stochastic integration',
        description:
          'Build the Ito integral for adapted predictable integrands via the $L^2$ Ito isometry, extend to local martingales and semimartingales, and contrast Ito and Stratonovich conventions.',
      },
      {
        unitNumber: 4,
        title: 'Ito lemma and multidimensional stochastic calculus',
        description:
          'Derive one-dimensional and multidimensional Ito change-of-variable formulas, integration by parts with quadratic covariation, and Levy characterization of Brownian motion.',
      },
      {
        unitNumber: 5,
        title: 'Stochastic differential equations and diffusions',
        description:
          'Analyze existence and uniqueness of strong and weak SDE solutions, apply Picard iteration and the Yamada-Watanabe theorem, and compute explicit diffusion processes.',
      },
      {
        unitNumber: 6,
        title: 'Girsanov theorem, Cameron-Martin, and Feynman-Kac PDEs',
        description:
          'Shift drift by changing probability measure via Girsanov theorem and Novikov condition, and connect diffusion expectations to parabolic partial differential equations via Feynman-Kac.',
      },
    ],
    milestones: [
      'Applies one-dimensional and multidimensional Ito lemma accurately, including second-order quadratic variation drift terms.',
      'Verifies adaptedness and square-integrability hypotheses to apply the Ito isometry and martingale representation.',
      'Solves linear and geometric SDEs explicitly and distinguishes pathwise uniqueness from uniqueness in law via Yamada-Watanabe.',
      'Uses Girsanov change of measure and the Feynman-Kac formula to translate parabolic PDEs into expectations of diffusions.',
    ],
    misconceptions: [
      {
        title: 'Applying the classical chain rule to functions of Brownian motion',
        explanation:
          "In ordinary calculus, $(dx)^2$ vanishes faster than $dt$, so $df(x_t) = f'(x_t)\\,dx_t$. Because Brownian increments satisfy $(dB_t)^2 = dt$ in the $L^2$ limit, the second-order Taylor term survives and Ito lemma adds $\\frac{1}{2} f''(B_t)\\,dt$.",
      },
      {
        title: 'Assuming Ito and Stratonovich integrals give the same answer',
        explanation:
          'For smooth integrators, Riemann sums converge to the same limit regardless of where the integrand is sampled inside each subinterval. Because Brownian motion has nonzero quadratic variation, left-endpoint Ito sums preserve the martingale property, whereas midpoint Stratonovich sums obey the ordinary chain rule and differ by a half-covariation drift term.',
      },
      {
        title: 'Treating an SDE as an ODE driven by a classical derivative dB_t/dt',
        explanation:
          'Brownian sample paths are almost surely nowhere differentiable, so white noise $dB_t/dt$ does not exist as an ordinary function. The differential notation $dX_t = b\\,dt + \\sigma\\,dB_t$ is always shorthand for the integral equation $X_t = X_0 + \\int_0^t b\\,ds + \\int_0^t \\sigma\\,dB_s$.',
      },
      {
        title: 'Integrating non-adapted processes that peek into future Brownian increments',
        explanation:
          'The Ito construction requires the integrand at time $t$ to be measurable with respect to $\\mathcal{F}_t$ so it is independent of future increments $B_{t+h} - B_t$. Allowing future information breaks both the Ito isometry and the martingale property of the stochastic integral.',
      },
    ],
    faqs: [
      {
        question:
          'Why does Ito lemma contain a second-derivative term that ordinary calculus lacks?',
        answer:
          "A smooth path has zero quadratic variation over fine partitions, so second-order terms in Taylor expansion vanish in the limit. Brownian motion fluctuates at scale $\\sqrt{dt}$, giving finite quadratic variation $[B]_t = t$ and forcing the $\\frac{1}{2} f''(B_t)\\,dt$ correction term to remain.",
      },
      {
        question: 'What is the difference between a strong solution and a weak solution of an SDE?',
        answer:
          'A strong solution is constructed as a measurable functional of a pre-specified Brownian motion on a fixed filtered probability space. A weak solution allows constructing both the probability space and the driving Brownian motion alongside the process $X_t$ so the integral equation holds.',
      },
      {
        question: 'How does Girsanov theorem remove drift from a Brownian motion?',
        answer:
          'Girsanov theorem defines an equivalent probability measure $\\mathbb{Q}$ using an exponential martingale Radon-Nikodym density $d\\mathbb{Q}/d\\mathbb{P}$. Reweighting sample-path probabilities tilts the drift so that a drifted Brownian motion under $\\mathbb{P}$ becomes a standard driftless Brownian motion under $\\mathbb{Q}$.',
      },
      {
        question:
          'How does the Feynman-Kac formula link stochastic differential equations to PDEs?',
        answer:
          'Feynman-Kac expresses the solution $u(t, x)$ of a linear parabolic PDE with potential and terminal data as the expected value of a discounted payoff evaluated along an Ito diffusion started at $x$. This turns deterministic PDE boundary problems into probabilistic expectations and vice versa.',
      },
    ],
  },
  'information-coding-theory': {
    courseSlug: 'information-coding-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Information & Coding Theory Open Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Information and Coding Theory syllabus: Shannon entropy, data compression, channel capacity, rate distortion, linear codes, and Reed-Solomon.',
    excerpt:
      'Information theory quantifies fundamental limits on data compression and noisy communication, while algebraic coding theory builds explicit error-correcting codes approaching those bounds. This syllabus covers Shannon entropy, source and channel coding theorems, rate distortion, linear block codes, Reed-Solomon codes, and modern iterative decoders.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Shannon entropy, mutual information, and KL divergence',
        description:
          'Define Shannon entropy $H(X)$, joint and conditional entropies, mutual information $I(X; Y)$, and Kullback-Leibler divergence $D_{\\mathrm{KL}}(P \\parallel Q)$, proving chain rules and data-processing inequalities.',
      },
      {
        unitNumber: 2,
        title: 'Lossless compression, AEP, and source coding',
        description:
          'Prove the Asymptotic Equipartition Property and typical-set bounds, derive the Kraft-McMillan inequality for prefix codes, establish Shannon Source Coding Theorem, and construct optimal Huffman codes.',
      },
      {
        unitNumber: 3,
        title: 'Noisy channels and the Channel Coding Theorem',
        description:
          'Compute capacity of discrete memoryless and symmetric channels, prove achievability and converse bounds via joint typicality, and derive Gaussian channel capacity $C = B \\log_2(1 + \\mathrm{SNR})$ and water-filling.',
      },
      {
        unitNumber: 4,
        title: 'Differential entropy and rate-distortion theory',
        description:
          'Extend entropy to continuous distributions, formulate lossy compression limits via the rate-distortion function $R(D)$, and compute optimal test channels with the Blahut-Arimoto algorithm.',
      },
      {
        unitNumber: 5,
        title: 'Linear block codes, syndromes, and distance bounds',
        description:
          'Represent linear codes over finite fields via generator matrices $G$ and parity-check matrices $H$, perform syndrome decoding on Hamming codes, and prove Singleton and Gilbert-Varshamov bounds.',
      },
      {
        unitNumber: 6,
        title: 'Cyclic, BCH, Reed-Solomon, and iterative codes',
        description:
          'Construct cyclic and Reed-Solomon codes using finite-field polynomials and Berlekamp-Massey decoding, and introduce sparse-graph iterative codes including LDPC and Turbo codes.',
      },
    ],
    milestones: [
      'Computes entropy, mutual information, and parallel Gaussian channel capacities using Kuhn-Tucker water-filling conditions.',
      'Builds optimal Huffman prefix trees and verifies typical-set bounds in Shannon source and channel coding proofs.',
      'Constructs systematic generator and parity-check matrices and performs syndrome decoding for Hamming and linear block codes.',
      'Designs Reed-Solomon generator polynomials over finite fields and checks code parameters against Singleton and Gilbert-Varshamov limits.',
    ],
    misconceptions: [
      {
        title: 'Equating Shannon entropy with raw uncompressed file size',
        explanation:
          'Entropy measures intrinsic statistical uncertainty per symbol, not the byte count of an arbitrary encoding. A huge repetitive file carries almost zero entropy and compresses drastically, whereas a much smaller string of independent uniform bits has maximal entropy per bit.',
      },
      {
        title: 'Thinking operating below channel capacity gives zero error at finite block length',
        explanation:
          'Shannon Channel Coding Theorem guarantees that error probability vanishes in the asymptotic limit as block length $n \\to \\infty$ for any rate $R < C$. At any fixed finite block length $n$, a positive error probability remains and shrinks exponentially with $n$ according to the error exponent.',
      },
      {
        title: 'Expecting a code to exceed the Singleton distance bound d <= n - k + 1',
        explanation:
          'By the Pigeonhole Principle, projecting $q^k$ codewords of length $n$ onto their first $k - 1$ coordinates forces two distinct codewords to agree there, so they can differ in at most $n - k + 1$ remaining positions. Codes attaining equality, such as Reed-Solomon codes, are maximum distance separable.',
      },
      {
        title: 'Treating differential entropy as invariant under rescaling like discrete entropy',
        explanation:
          'Unlike discrete Shannon entropy, differential entropy $h(X)$ can be negative and shifts by $\\log |a|$ when a continuous random variable is scaled to $aX$. Mutual information $I(X; Y) = h(X) - h(X \\mid Y)$ cancels this scaling shift and remains well-defined and nonnegative.',
      },
    ],
    faqs: [
      {
        question: 'Why is the Kullback-Leibler divergence D_KL(P || Q) not a true metric?',
        answer:
          'KL divergence is always nonnegative and vanishes only when $P = Q$, but it is neither symmetric nor does it satisfy the triangle inequality. Operationally, $D_{\\mathrm{KL}}(P \\parallel Q)$ measures the exact extra bits per symbol paid when compressing a true source $P$ with a code designed for $Q$.',
      },
      {
        question: 'What is water-filling in Gaussian channel capacity problems?',
        answer:
          'When allocating a fixed total transmit power across parallel independent Gaussian channels with unequal noise variances, Kuhn-Tucker optimization pours power into the lowest-noise channels first up to a common water level. Channels whose noise floor sits above the water level receive zero power rather than negative power.',
      },
      {
        question: 'Why are Reed-Solomon codes so effective against burst errors?',
        answer:
          'Reed-Solomon codes treat blocks of consecutive bits as single symbols in a finite field $\\mathbb{F}_{2^m}$ and achieve the Singleton bound $d = n - k + 1$. A burst of adjacent bit flips corrupts only a few field symbols, allowing algebraic polynomial decoding to recover the full codeword cleanly.',
      },
      {
        question: 'How do LDPC codes approach Shannon capacity with practical decoding speed?',
        answer:
          'Low-density parity-check codes use sparse bipartite factor graphs instead of dense algebraic parity checks. Belief-propagation message passing along the sparse graph approximates maximum-likelihood decoding in near-linear time while operating fractions of a decibel from the Shannon limit.',
      },
    ],
  },
  'probabilistic-extremal-combinatorics': {
    courseSlug: 'probabilistic-extremal-combinatorics',
    updatedAt: '2026-12-21',
    seoTitle: 'Probabilistic & Extremal Combinatorics Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Probabilistic and Extremal Combinatorics syllabus: Lovasz Local Lemma, random graphs, Szemeredi regularity, Ramsey bounds, and martingales.',
    excerpt:
      'Probabilistic and extremal combinatorics proves existence of complex discrete structures via randomness and determines sharp density thresholds forcing forbidden substructures. This syllabus covers the probabilistic method, Erdos-Renyi random graphs, Turan and Szemeredi regularity, Ramsey theory, algebraic polynomial methods, and combinatorial concentration.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'The probabilistic method and Lovasz Local Lemma',
        description:
          'Establish existence of combinatorial structures using linearity of expectation, alteration, first and second moment methods, and symmetric and asymmetric forms of the Lovasz Local Lemma.',
      },
      {
        unitNumber: 2,
        title: 'Random graphs G(n, p) and threshold phenomena',
        description:
          'Determine sharp and coarse threshold functions, locate small subgraph containment thresholds via maximum density, and analyze the Erdos-Renyi giant-component phase transition at $p = 1/n$.',
      },
      {
        unitNumber: 3,
        title: 'Extremal graph theory and Szemeredi Regularity Lemma',
        description:
          'Prove Turan theorem and the Erdos-Stone-Simonovits asymptotic density theorem, construct $\\epsilon$-regular partitions via Szemeredi Regularity Lemma, and deduce the Triangle Removal Lemma.',
      },
      {
        unitNumber: 4,
        title: 'Ramsey theory and hypergraph extremal problems',
        description:
          'Derive classical and graph Ramsey bounds, prove van der Waerden and Hales-Jewett theorems on monochromatic structure, and introduce hypergraph Turan problems and flag algebras.',
      },
      {
        unitNumber: 5,
        title: 'Polynomial, linear-algebraic, and spectral methods',
        description:
          'Apply Chevalley-Warning, Alon Combinatorial Nullstellensatz, rank-dimension arguments, Hoffman ratio bound, and the Expander Mixing Lemma to discrete extremal questions.',
      },
      {
        unitNumber: 6,
        title: 'Martingale and convex-distance concentration in combinatorics',
        description:
          'Bound deviations of graph invariants such as chromatic number using vertex- and edge-exposure martingales, Azuma-Hoeffding, McDiarmid, Janson, and Talagrand inequalities.',
      },
    ],
    milestones: [
      'Computes subgraph containment thresholds in $G(n, p)$ using first and second moment methods and verifies balancedness conditions.',
      'Applies the Lovasz Local Lemma with verified mutual-independence dependency graphs to prove hypergraph coloring and satisfiability bounds.',
      'Uses Turan theorem, Erdos-Stone-Simonovits, and Szemeredi Regularity with the Triangle Removal Lemma to prove extremal density results.',
      'Applies Combinatorial Nullstellensatz, spectral bounds, and exposure-martingale inequalities to prove tight combinatorial estimates.',
    ],
    misconceptions: [
      {
        title: 'Assuming an exploding expected count guarantees a subgraph appears in G(n, p)',
        explanation:
          'Showing $\\mathbb{E}[X_n] \\to \\infty$ is never sufficient on its own to prove $\\mathbb{P}(X_n > 0) \\to 1$. For a non-balanced graph such as a clique $K_4$ with a pendant edge attached, the expected copy count can diverge while the denser $K_4$ core still appears with probability tending to 0.',
      },
      {
        title: 'Checking only pairwise independence in the Lovasz Local Lemma',
        explanation:
          'The Lovasz Local Lemma dependency graph requires each bad event $A_i$ to be mutually independent of the entire joint collection of all non-neighbor events simultaneously. Verifying pairwise independence one edge at a time can fail catastrophically when higher-order correlations exist.',
      },
      {
        title:
          'Treating the partition count in Szemeredi Regularity Lemma as polynomial in 1/epsilon',
        explanation:
          'Regularity partitions guarantee a bounded number of parts independent of graph size $n$, which can hide how huge that constant is as a function of $\\epsilon$. Gowers lower bound proves the number of parts must grow as an exponential tower in $1/\\epsilon$, making regularity primarily an asymptotic tool.',
      },
      {
        title: 'Miscalculating Lipschitz step bounds in exposure martingales',
        explanation:
          'Applying Azuma-Hoeffding or McDiarmid inequalities requires a worst-case bound $c_i$ on how much revealing one vertex or edge can shift the conditional expectation. Using an average-case increment instead of a uniform worst-case bound invalidates the exponential tail estimate.',
      },
    ],
    faqs: [
      {
        question:
          'How can probability prove the existence of deterministic graphs with no randomness in the statement?',
        answer:
          'If a random coloring or random graph satisfies a target combinatorial property with strictly positive probability, then at least one concrete outcome in the sample space must possess that property. Erdos used this idea to give exponential lower bounds on Ramsey numbers far beyond any known explicit construction.',
      },
      {
        question: 'What is the geometric idea behind Szemeredi Regularity Lemma?',
        answer:
          'Regularity states that every sufficiently large dense graph can be partitioned into a bounded number of roughly equal vertex classes so that almost all pairs of classes behave like uniform random bipartite graphs. This replaces messy dense graphs with a finite weighted reduced graph, unlocking proofs like the Triangle Removal Lemma and Roth theorem.',
      },
      {
        question: 'What does Alon Combinatorial Nullstellensatz let you avoid computing?',
        answer:
          'When a polynomial has a nonzero leading monomial coefficient over a field, Combinatorial Nullstellensatz guarantees a non-vanishing point inside any sufficiently large Cartesian grid of subsets. This proves existence results in additive combinatorics and graph coloring without constructing an explicit witness by hand.',
      },
      {
        question:
          'Why does Talagrand inequality outperform Azuma-Hoeffding on problems like longest increasing subsequences?',
        answer:
          'Azuma-Hoeffding bounds scale with the total number of exposed random variables, which can be too loose when a statistic depends on only a small certificate of coordinates. Talagrand convex-distance inequality scales with the certificate size, delivering sharp concentration around the median for quantities such as longest increasing subsequence length.',
      },
    ],
  },
  'model-proof-theory': {
    courseSlug: 'model-proof-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Model Theory & Proof Theory Open Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Model and Proof Theory syllabus: compactness, quantifier elimination, types, Gentzen sequent calculus, cut elimination, and incompleteness.',
    excerpt:
      'Graduate mathematical logic investigates formal theories from two complementary perspectives: the semantic universe of models satisfying axioms and the syntactic structure of formal derivations. This syllabus covers compactness, quantifier elimination, Stone spaces of types, Gentzen sequent calculus, cut elimination, and Godel incompleteness.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'First-order structures, elementary embeddings, and Lowenheim-Skolem',
        description:
          'Distinguish substructures from elementary substructures using the Tarski-Vaught test and prove the upward and downward Lowenheim-Skolem theorems on model cardinalities.',
      },
      {
        unitNumber: 2,
        title: 'Compactness and non-standard models',
        description:
          'Apply the Compactness Theorem to build non-standard models of Peano arithmetic and hyperreal fields, establishing expressive limits of first-order logic.',
      },
      {
        unitNumber: 3,
        title: 'Quantifier elimination in algebra and geometry',
        description:
          'Prove structural tests for quantifier elimination and apply them to dense linear orders without endpoints, algebraically closed fields $\\mathrm{ACF}_p$, and real closed fields $\\mathrm{RCF}$.',
      },
      {
        unitNumber: 4,
        title: 'Types, Stone spaces, omitting types, and categoricity',
        description:
          'Topologize complete $n$-types as compact totally disconnected Stone spaces, prove the Omitting Types and Ryll-Nardzewski theorems, and survey Morley uncountable categoricity.',
      },
      {
        unitNumber: 5,
        title: 'Gentzen sequent calculus and cut elimination',
        description:
          'Compare Hilbert systems, natural deduction, and Gentzen sequent calculi $\\mathrm{LK}$ and $\\mathrm{LJ}$, and prove Gentzen Hauptsatz (Cut-Elimination Theorem) with subformula consistency consequences.',
      },
      {
        unitNumber: 6,
        title: 'Godel incompleteness, Tarski undefinability, and ordinals',
        description:
          'Prove Godel First and Second Incompleteness Theorems via arithmetization and the diagonal lemma, establish Tarski undefinability of truth, and introduce Gentzen ordinal $\\epsilon_0$.',
      },
    ],
    milestones: [
      'Applies the Tarski-Vaught test and Lowenheim-Skolem theorems to construct and verify elementary submodels.',
      'Proves quantifier elimination for $\\mathrm{ACF}_p$ and $\\mathrm{RCF}$ and deduces algebraic consequences such as decidability and Ax-Grothendieck.',
      'Executes principal and rank-reducing cut-elimination steps in Gentzen sequent calculus $\\mathrm{LK}$ to obtain analytic subformula proofs.',
      'Constructs diagonal self-referential sentences to verify Godel incompleteness and Tarski undefinability of truth.',
    ],
    misconceptions: [
      {
        title: 'Assuming any substructure preserves the truth of all first-order formulas',
        explanation:
          'A substructure preserves quantifier-free formulas, not quantified statements whose witnesses may live only in the larger ambient model. For example, $\\mathbb{Q}$ is an ordered-field substructure of $\\mathbb{R}$, yet the sentence "there exists $x$ with $x^2 = 2$" holds in $\\mathbb{R}$ and fails in $\\mathbb{Q}$.',
      },
      {
        title: 'Treating quantifier elimination as writing an explicit algebraic formula for roots',
        explanation:
          'Quantifier elimination replaces a quantified formula with an equivalent Boolean combination of quantifier-free atomic conditions, such as polynomial equalities and sign inequalities. In real closed fields, deciding whether a quintic has a real root does not require solving it by radicals.',
      },
      {
        title: 'Conflating Godel Completeness Theorem with Godel Incompleteness Theorems',
        explanation:
          'Godel Completeness Theorem applies to first-order logic itself: every sentence valid in all models of a theory has a finite formal proof. Godel Incompleteness Theorems apply to sufficiently strong computable axiom systems like Peano Arithmetic: no consistent recursively enumerable extension can prove or refute every arithmetic sentence.',
      },
      {
        title: 'Assuming cut elimination keeps proof length small',
        explanation:
          'Eliminating cuts removes detours through intermediate lemmas so every formula in the resulting proof is a subformula of the conclusion. However, eliminating cuts can cause a non-elementary tower-of-exponentials blowup in proof size, illustrating why lemmas are indispensable in mathematical practice.',
      },
    ],
    faqs: [
      {
        question:
          'Why is the Compactness Theorem considered the workhorse of first-order model theory?',
        answer:
          'Compactness says a set of first-order sentences has a model if and only if every finite subset has a model. Adding infinitely many constant-symbol inequalities or infinitesimal constraints immediately builds non-standard models of arithmetic and analysis that cannot be seen inside finite fragments alone.',
      },
      {
        question:
          'What algebraic payoff comes from proving quantifier elimination for ACF_p or RCF?',
        answer:
          'Quantifier elimination shows that every definable subset in an algebraically closed field is constructible and every definable subset in a real closed field is semialgebraic. It immediately yields Chevalley theorem on images of varieties, Tarski decidability of real geometry, and transfer principles across fields of the same characteristic.',
      },
      {
        question: 'Why did Gentzen introduce the sequent calculus to study consistency?',
        answer:
          'In Hilbert-style systems, modus ponens can introduce arbitrary unrelated formulas in the middle of a proof, making global structural analysis nearly impossible. Gentzen sequent calculus isolates that detour into a single Cut rule, and eliminating cuts yields the subformula property, proving consistency of pure logic immediately.',
      },
      {
        question:
          'How does Gentzen consistency proof for Peano Arithmetic avoid contradicting Godel Second Incompleteness Theorem?',
        answer:
          'Godel Second Incompleteness Theorem states that Peano Arithmetic cannot prove its own consistency using only methods formalizable inside Peano Arithmetic. Gentzen proof uses quantifier-free transfinite induction up to the countable ordinal $\\epsilon_0$, a principle strictly stronger than what Peano Arithmetic itself can prove.',
      },
    ],
  },
  'computability-complexity': {
    courseSlug: 'computability-complexity',
    updatedAt: '2026-12-21',
    seoTitle: 'Computability & Complexity Open Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Computability and Complexity syllabus: Turing machines, Rice theorem, arithmetical hierarchy, P vs NP, Cook-Levin, PSPACE, and PCP.',
    excerpt:
      'Computability and complexity theory map the mathematical boundary between what algorithms can decide at all and what they can solve within bounded time, space, or randomness. This syllabus progresses from Turing machines, Rice theorem, and the Arithmetical Hierarchy to Cook-Levin, $\\mathrm{PSPACE}$, interactive proofs, and the PCP theorem.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Turing machines, universal computation, and Church-Turing thesis',
        description:
          'Formalize deterministic and multitape Turing machines, distinguish decidable (recursive) from recognizable (recursively enumerable) languages, and construct universal Turing machines.',
      },
      {
        unitNumber: 2,
        title: 'Undecidability, Rice theorem, and the Recursion Theorem',
        description:
          'Prove undecidability of the Halting Problem via diagonalization, transfer undecidability with mapping reductions, apply Rice theorem to semantic properties, and use Kleene Recursion Theorem.',
      },
      {
        unitNumber: 3,
        title: 'Oracle machines, Turing reductions, and the Arithmetical Hierarchy',
        description:
          'Compare mapping and Turing reductions, build the Arithmetical Hierarchy of alternating quantifiers, prove Post theorem linking jumps to quantifier levels, and survey Turing degrees.',
      },
      {
        unitNumber: 4,
        title: 'Deterministic, nondeterministic, and space complexity classes',
        description:
          'Define $\\mathrm{P}$, $\\mathrm{NP}$, $\\mathrm{coNP}$, $\\mathrm{PSPACE}$, $\\mathrm{L}$, and $\\mathrm{NL}$, prove time and space hierarchy theorems, and establish Savitch theorem and Immerman-Szelepcsenyi closure under complement.',
      },
      {
        unitNumber: 5,
        title: 'Cook-Levin theorem and polynomial-time Karp reductions',
        description:
          'Prove SAT is $\\mathrm{NP}$-complete via computation tableaux in the Cook-Levin theorem and construct polynomial-time reductions across 3-SAT, Clique, Vertex Cover, and 3-Coloring.',
      },
      {
        unitNumber: 6,
        title: 'Polynomial hierarchy, randomness, interactive proofs, and PCP',
        description:
          'Explore $\\mathrm{PH}$, randomized classes $\\mathrm{BPP}$ and $\\mathrm{RP}$, Shamir theorem $\\mathrm{IP} = \\mathrm{PSPACE}$, relativization barriers (Baker-Gill-Solovay), and the Probabilistically Checkable Proofs (PCP) theorem.',
      },
    ],
    milestones: [
      'Diagnoses language undecidability via mapping reductions and Rice theorem while respecting semantic invariance conditions.',
      'Classifies decision problems inside the Arithmetical Hierarchy using quantifier alternation and Post theorem.',
      'Constructs rigorous polynomial-time Karp reductions in the correct direction to prove $\\mathrm{NP}$-completeness and $\\mathrm{PSPACE}$-completeness.',
      'Analyzes time-space trade-offs, randomized error amplification in $\\mathrm{BPP}$, and oracle relativization barriers to separating $\\mathrm{P}$ from $\\mathrm{NP}$.',
    ],
    misconceptions: [
      {
        title: 'Reversing the direction of a polynomial-time hardness reduction',
        explanation:
          'Reducing a new problem $X$ to 3-SAT shows only that $X$ is no harder than 3-SAT, placing $X$ inside $\\mathrm{NP}$ rather than proving hardness. To prove $X$ is $\\mathrm{NP}$-hard, you must reduce a known hard problem such as 3-SAT to $X$ so any fast solver for $X$ would solve 3-SAT.',
      },
      {
        title: 'Applying Rice theorem to syntactic properties of Turing machine code',
        explanation:
          'Rice theorem states that every nontrivial semantic property of the language recognized by a Turing machine is undecidable. Syntactic questions about the machine description itself, such as whether it has at most 50 states or moves right on step 1, are trivially decidable.',
      },
      {
        title: 'Confusing NP-completeness with undecidability',
        explanation:
          'Every language in $\\mathrm{NP}$ is completely decidable by deterministic brute-force search over all polynomial-length certificates. $\\mathrm{NP}$-completeness concerns whether exponential worst-case search can be compressed into polynomial time, not whether an algorithm exists at all.',
      },
      {
        title: 'Expecting diagonalization alone to separate P from NP',
        explanation:
          'Standard diagonalization and simulation proofs carry over identically when every machine is given access to an arbitrary oracle. By the Baker-Gill-Solovay theorem, there exist oracles $A$ with $\\mathrm{P}^A = \\mathrm{NP}^A$ and $B$ with $\\mathrm{P}^B \\ne \\mathrm{NP}^B$, proving that resolving $\\mathrm{P}$ versus $\\mathrm{NP}$ requires non-relativizing techniques.',
      },
    ],
    faqs: [
      {
        question: 'What is the difference between a mapping reduction and a Turing reduction?',
        answer:
          'A mapping reduction transforms each input instance $x$ of problem $A$ into a single computable instance $f(x)$ of problem $B$ with the exact same yes/no answer. A Turing reduction lets an algorithm for $A$ call an oracle for $B$ multiple times and negate answers, so it does not preserve recognizability versus co-recognizability.',
      },
      {
        question: 'Why is Savitch theorem surprising for nondeterministic space complexity?',
        answer:
          'For time complexity, removing nondeterminism is only known to cost an exponential slowdown in general. For space complexity, Savitch divide-and-conquer reachability algorithm simulates nondeterministic space $S(n)$ deterministically in space $O(S(n)^2)$, proving $\\mathrm{NPSPACE} = \\mathrm{PSPACE}$.',
      },
      {
        question: 'What does IP = PSPACE reveal about interactive proof systems?',
        answer:
          'Adding private randomness and polynomial rounds of interaction between a computationally bounded verifier and an unbounded prover expands verification power from $\\mathrm{NP}$ all the way to $\\mathrm{PSPACE}$. Arithmetization over finite fields turns quantified Boolean formulas into low-degree polynomial identities checked at random points.',
      },
      {
        question:
          'How does the PCP theorem connect proof verification to hardness of approximation?',
        answer:
          'The PCP theorem shows every $\\mathrm{NP}$ proof can be rewritten so a randomized verifier checks only a constant number of bits while catching any invalid claim with constant probability. Reading those local checks as constraints directly proves that approximating problems like Max-3SAT beyond a fixed constant ratio is $\\mathrm{NP}$-hard.',
      },
    ],
  },
  'mathematical-physics': {
    courseSlug: 'mathematical-physics',
    updatedAt: '2026-12-21',
    seoTitle: 'Mathematical Physics: Graduate Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Mathematical Physics syllabus: geometric mechanics, Noether theorem, self-adjoint operators, Yang-Mills gauge bundles, and general relativity.',
    excerpt:
      'Mathematical physics casts classical mechanics, quantum theory, gauge fields, and general relativity in the exact language of symplectic manifolds, spectral analysis, and fiber bundles. This syllabus covers variational mechanics, Stone and Kato-Rellich operator theory, Schrodinger spectra, Yang-Mills connections, and Penrose-Hawking singularity theorems.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Variational mechanics, tangent bundles, and Noether theorem',
        description:
          'Formulate Euler-Lagrange equations on tangent bundles and Hamiltonian dynamics on cotangent bundles, proving Noether theorem linking continuous Lie group symmetries to conserved currents.',
      },
      {
        unitNumber: 2,
        title: 'Unbounded operators, Stone theorem, and self-adjoint extensions',
        description:
          'Distinguish symmetric from self-adjoint operators on Hilbert space, analyze deficiency indices, prove Stone theorem for unitary time evolution, and apply the Kato-Rellich perturbation theorem.',
      },
      {
        unitNumber: 3,
        title: 'Spectral theory of Schrodinger operators',
        description:
          'Separate discrete bound-state eigenvalues from the essential spectrum using Weyl criterion, study potential wells and hydrogen-like Hamiltonians, and introduce mathematical scattering theory.',
      },
      {
        unitNumber: 4,
        title: 'Principal bundles, connections, and Yang-Mills gauge theory',
        description:
          'Construct connections and curvature 2-forms $F = dA + \\frac{1}{2}[A, A]$ on principal fiber bundles, compute Chern-Weil characteristic forms, and derive the Yang-Mills field equations.',
      },
      {
        unitNumber: 5,
        title: 'Lorentzian geometry, causality, and Einstein field equations',
        description:
          'Study Lorentzian metrics, causal cones, and global hyperbolicity, derive the Einstein field equations from the Einstein-Hilbert action, and survey the Cauchy initial-value formulation.',
      },
      {
        unitNumber: 6,
        title: 'Black hole horizons and Penrose-Hawking singularity theorems',
        description:
          'Analyze Schwarzschild and Kerr conformal diagrams, derive geodesic focusing via the Raychaudhuri equation, and prove causal geodesic incompleteness from trapped surfaces.',
      },
    ],
    milestones: [
      'Derives Noether conserved currents from Lie group symmetries on Lagrangian and Hamiltonian phase spaces.',
      'Verifies essential self-adjointness of Schrodinger Hamiltonians using deficiency indices and the Kato-Rellich theorem.',
      'Computes non-abelian gauge curvature 2-forms $F = dA + \\frac{1}{2}[A, A]$ and verifies gauge covariance on principal bundles.',
      'Applies the Raychaudhuri equation and energy conditions to diagnose geodesic focusing and Penrose-Hawking incompleteness.',
    ],
    misconceptions: [
      {
        title: 'Assuming every symmetric operator on a dense domain defines valid quantum dynamics',
        explanation:
          'Checking $\\langle A\\psi, \\phi \\rangle = \\langle \\psi, A\\phi \\rangle$ on smooth compactly supported functions only establishes symmetry, not self-adjointness. By Stone theorem, only a strictly self-adjoint operator ($A = A^*$) generates a unique unitary evolution group $e^{-itA}$; mere symmetric operators can have multiple boundary extensions or none at all.',
      },
      {
        title:
          'Picturing a gravitational singularity as a point of infinite density inside spacetime',
        explanation:
          'A Lorentzian manifold carries a smooth metric at every one of its points, so a singularity is excised rather than present as a point of the manifold. Penrose and Hawking diagnose singularities intrinsically through geodesic incompleteness: timelike or null geodesics that terminate at a finite affine parameter.',
      },
      {
        title: 'Computing non-abelian Yang-Mills curvature as F = dA',
        explanation:
          'The linear formula $F = dA$ works for abelian $\\mathrm{U}(1)$ electromagnetism only because the Lie bracket vanishes identically. For non-abelian gauge groups like $\\mathrm{SU}(2)$ or $\\mathrm{SU}(3)$, gauge covariance demands the quadratic commutator term $F = dA + \\frac{1}{2}[A, A]$, which gives rise to self-interacting gauge bosons.',
      },
      {
        title: 'Ignoring operator domains when checking quantum commutation relations',
        explanation:
          'Unbounded position and momentum operators cannot be defined on the whole Hilbert space by the Hellinger-Toeplitz theorem. Formal algebraic manipulations with $[X, P] = i\\hbar$ without tracking invariant dense domains can produce false contradictions and missed boundary terms.',
      },
    ],
    faqs: [
      {
        question:
          'Why does rigorous quantum mechanics care so much about self-adjointness versus Hermiticity?',
        answer:
          'For bounded finite-dimensional matrices, symmetry and self-adjointness coincide, so boundary conditions never arise. For unbounded differential operators like $-\\frac{d^2}{dx^2}$ on an interval, the choice of domain determines physical boundary behavior (such as reflecting versus periodic walls) and whether unitary probability-preserving time evolution exists.',
      },
      {
        question: 'What does the Kato-Rellich theorem guarantee for atomic Schrodinger operators?',
        answer:
          'Kato-Rellich proves that adding a symmetric potential $V$ that is relatively bounded with respect to the kinetic Laplacian with relative bound less than 1 preserves self-adjointness on the same domain. This establishes that Coulomb Hamiltonians for atoms and molecules generate well-defined unitary quantum dynamics.',
      },
      {
        question: 'How do principal fiber bundles formalize gauge fields in physics?',
        answer:
          'The base manifold is spacetime, the structure group $G$ encodes internal symmetries such as $\\mathrm{U}(1)$ or $\\mathrm{SU}(2)$, and a gauge potential $A$ is a local pullback of a connection 1-form on the principal $G$-bundle. Gauge transformations correspond to changing local sections, automatically explaining why field strength $F$ transforms covariantly.',
      },
      {
        question:
          'How does the Raychaudhuri equation drive the Penrose-Hawking singularity theorems?',
        answer:
          'Under energy conditions such as non-negative Ricci contraction along null or timelike vectors, the Raychaudhuri equation forces converging congruences of geodesics to develop focal points in finite affine parameter. Combined with a closed trapped surface and global hyperbolicity, this focusing produces an unavoidable incomplete geodesic.',
      },
    ],
  },
  'quantum-information-theory': {
    courseSlug: 'quantum-information-theory',
    updatedAt: '2026-12-21',
    seoTitle: 'Quantum Information Theory Open Syllabus | StudyTree',
    seoDescription:
      'Free Stage 6 Quantum Information Theory syllabus: density matrices, CPTP channels, entanglement, von Neumann entropy, Holevo bound, and stabilizer codes.',
    excerpt:
      'Quantum information theory generalizes Shannon information and coding theory from probability distributions to density operators and completely positive channels on Hilbert spaces. This syllabus covers mixed states, Kraus and Stinespring representations, entanglement detection, von Neumann entropy, channel capacities, and stabilizer and topological quantum error correction.',
    typicalAgeRange: '22-',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Density operators, Bloch ball, and partial trace',
        description:
          'Represent pure and mixed quantum states as positive trace-one density operators, visualize single-qubit states inside the Bloch ball, and extract subsystem states via the partial trace.',
      },
      {
        unitNumber: 2,
        title: 'Quantum channels, Kraus operators, and Stinespring dilation',
        description:
          'Characterize physical quantum evolutions as completely positive trace-preserving (CPTP) maps, derive Kraus operator-sum representations, and realize every channel as unitary coupling to an environment.',
      },
      {
        unitNumber: 3,
        title: 'Bipartite entanglement, Schmidt rank, and PPT criterion',
        description:
          'Analyze Bell states via Schmidt decomposition, separate product and separable states from entangled states using entanglement witnesses, concurrence, and the Peres-Horodecki partial transpose criterion.',
      },
      {
        unitNumber: 4,
        title: 'Von Neumann entropy and strong subadditivity',
        description:
          'Define quantum entropy $S(\\rho) = -\\operatorname{Tr}(\\rho \\ln \\rho)$ and quantum relative entropy, proving Klein inequality, subadditivity, data processing, and the Lieb-Ruskai strong subadditivity theorem.',
      },
      {
        unitNumber: 5,
        title: 'Quantum channel capacities and the Holevo bound',
        description:
          'Bound accessible classical information via the Holevo quantity, prove the Holevo-Schumacher-Westmoreland (HSW) classical capacity theorem, and introduce coherent information $Q$ for quantum transmission.',
      },
      {
        unitNumber: 6,
        title: 'Quantum error correction, stabilizers, and surface codes',
        description:
          'Discretize continuous qubit errors through the Shor and Calderbank-Shor-Steane (CSS) codes, formalize Pauli stabilizer groups, and study topological protection in Kitaev Toric Code.',
      },
    ],
    milestones: [
      'Verifies complete positivity and trace preservation of quantum channels using Choi matrices, Kraus operators, and Stinespring dilations.',
      'Detects bipartite entanglement using Schmidt rank, entanglement witnesses, and negative eigenvalues of the partial transpose.',
      'Computes von Neumann entropy, quantum mutual information, and Holevo bounds on noisy qubit channels.',
      'Constructs Pauli stabilizer generators and syndrome decoding maps for CSS codes and Kitaev Toric Code.',
    ],
    misconceptions: [
      {
        title: 'Assuming entanglement allows faster-than-light signaling',
        explanation:
          'Correlations between measurement outcomes on a shared Bell pair are strong, yet they cannot transmit a message without classical communication. By the No-Communication Theorem, the reduced density matrix $\\rho_B = \\operatorname{Tr}_A(\\rho_{AB})$ of the distant party is completely unchanged regardless of which measurement basis is chosen on side $A$.',
      },
      {
        title: 'Confusing a coherent quantum superposition with a classical mixed state',
        explanation:
          'The pure state $|+\\rangle = (|0\\rangle + |1\\rangle)/\\sqrt{2}$ and the maximally mixed state $\\frac{1}{2}|0\\rangle\\langle 0| + \\frac{1}{2}|1\\rangle\\langle 1|$ give identical 50-50 probabilities in the computational $Z$-basis. Measuring in the $X$-basis separates them immediately: $|+\\rangle$ yields a deterministic $+1$ outcome through interference, while the mixed state stays random with zero coherence.',
      },
      {
        title: 'Expecting subsystem quantum entropy to be at most the global system entropy',
        explanation:
          'In classical Shannon theory, $H(A) \\le H(A, B)$ always holds because joint uncertainty cannot be smaller than marginal uncertainty. For a pure maximally entangled Bell pair, the global von Neumann entropy is $S(\\rho_{AB}) = 0$ while each reduced subsystem has maximal entropy $S(\\rho_A) = \\ln 2$.',
      },
      {
        title: 'Treating positive maps as valid quantum channels without complete positivity',
        explanation:
          'Matrix transposition maps every positive semidefinite single-system density matrix to another valid density matrix, yet applying transpose to half of a Bell pair produces negative eigenvalues. Physical channels must remain positive even when tensored with the identity on an arbitrary entangled ancilla.',
      },
    ],
    faqs: [
      {
        question:
          'Why must a valid quantum channel be completely positive rather than merely positive?',
        answer:
          'A subsystem undergoing noise may be entangled with an untouched reference system elsewhere. Complete positivity guarantees that applying the channel to one half of any entangled state still yields a valid positive semidefinite joint density matrix, which fails for merely positive maps like the transpose.',
      },
      {
        question: 'How does the Peres-Horodecki (PPT) criterion detect quantum entanglement?',
        answer:
          'If a bipartite state $\\rho_{AB}$ is separable, taking the matrix transpose on subsystem $B$ alone leaves the operator positive semidefinite. Therefore any negative eigenvalue of the partial transpose certifies entanglement, and for $2 \\times 2$ and $2 \\times 3$ systems PPT is both necessary and sufficient for separability.',
      },
      {
        question:
          'How can quantum error correction fix continuous qubit rotations without measuring the encoded state?',
        answer:
          'Measuring multi-qubit Pauli stabilizer syndromes projects arbitrary continuous local errors onto a discrete set of Pauli $X$, $Y$, or $Z$ errors without revealing any information about the logical superposition amplitudes. The decoder then applies the matching Pauli recovery operator to restore the exact encoded state.',
      },
      {
        question:
          'What does the Holevo bound limit when sending classical bits through quantum states?',
        answer:
          'Although a single qubit lives in a continuous complex vector space, Holevo theorem proves that any measurement on $n$ qubits can reliably extract at most $n$ bits of classical information without pre-shared entanglement. More generally, accessible mutual information cannot exceed the Holevo quantity $\\chi$ of the prepared ensemble.',
      },
    ],
  },
};
