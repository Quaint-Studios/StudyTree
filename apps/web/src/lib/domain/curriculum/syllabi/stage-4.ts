/**
 * Authored Open Syllabus entries for planned Stage 4 (High School) Mathematics courses.
 */

import type { MathCourseSyllabus } from '#lib/domain/curriculum/syllabi/types.ts';

export const STAGE_4_SYLLABI: Readonly<Record<string, MathCourseSyllabus>> = {
  'algebra-i': {
    courseSlug: 'algebra-i',
    updatedAt: '2026-12-21',
    seoTitle: 'Algebra I (High School): Open Math Syllabus | StudyTree',
    seoDescription:
      'Free High School Algebra I syllabus covering functions, linear systems, polynomial factoring, quadratics, and exponential growth models.',
    excerpt:
      'Algebra I marks the shift from solving single arithmetic equations to comparing entire families of functions across tables, graphs, and symbolic rules. Equivalent to standard High School Algebra 1 and GCSE Higher Algebra, this syllabus builds fluency with linear systems, polynomial factoring, quadratic curves, and exponential growth.',
    typicalAgeRange: '14-18',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Relations, function notation, domain, range, and rate of change',
        description:
          'Distinguish functions from general relations, read and evaluate $f(x)$ notation, determine valid domain and range intervals, and compare average rates of change across tables and graphs.',
      },
      {
        unitNumber: 2,
        title: 'Systems of linear equations and inequalities',
        description:
          'Solve two-variable linear systems by graphing, substitution, and elimination, classify parallel and overlapping lines, and shade feasible solution regions for systems of inequalities.',
      },
      {
        unitNumber: 3,
        title: 'Polynomial operations and factoring',
        description:
          'Add, subtract, and multiply polynomials fluently, then reverse the process using greatest common factors, factoring by grouping, differences of squares, and quadratic trinomials $ax^2 + bx + c$.',
      },
      {
        unitNumber: 4,
        title: 'Quadratic functions, vertex form, and the Quadratic Formula',
        description:
          'Move cleanly between standard, factored, and vertex forms of a parabola, complete the square, and apply the Quadratic Formula $x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$ to locate roots and vertices.',
      },
      {
        unitNumber: 5,
        title: 'Exponential functions, rational exponents, and geometric sequences',
        description:
          'Model constant-percentage growth and decay with exponential functions, interpret rational exponents as roots and powers, and contrast geometric sequences with linear arithmetic growth.',
      },
    ],
    milestones: [
      'Interprets domain, range, intercepts, and rate of change for linear, quadratic, and exponential functions directly from equations, tables, and graphs.',
      'Solves systems of linear equations and inequalities analytically with substitution and elimination and verifies intersections graphically.',
      'Factors quadratic polynomials over the integers reliably and chooses between factoring, completing the square, and the Quadratic Formula based on equation structure.',
      'Distinguishes linear additive change from exponential multiplicative growth and writes models for real compound scenarios.',
    ],
    misconceptions: [
      {
        title: 'Expanding (a + b)^2 as a^2 + b^2 and dropping the middle term',
        explanation:
          'Students frequently distribute an exponent across a sum as if squaring behaved like multiplication. Sketching an area rectangle of width $(a + b)$ and height $(a + b)$ makes all four regions visible: $a^2$, $ab$, $ab$, and $b^2$, showing why the $2ab$ term cannot disappear.',
      },
      {
        title: 'Dropping the negative sign on -b in the Quadratic Formula',
        explanation:
          'When $b$ is negative, such as $b = -5$, learners often substitute $-5$ directly instead of $-(-5) = +5$, and square $-5$ without parentheses to get $-25$. Writing empty parentheses around every $b$ slot before substituting prevents sign errors.',
      },
      {
        title: 'Applying the Zero Product Property when the product is not zero',
        explanation:
          'Given $(x - 2)(x - 3) = 6$, students sometimes set $x - 2 = 6$ or $x - 3 = 6$. Many pairs of numbers multiply to 6, whereas only a zero factor can make a product equal 0, so the equation must be expanded and set equal to 0 before factoring.',
      },
      {
        title: 'Treating f(x) as f multiplied by x',
        explanation:
          'Because parentheses signal multiplication in arithmetic, beginners often divide both sides by $x$ when trying to isolate $f$. Reading $f(x)$ aloud as "the output of function $f$ at input $x$" keeps the function name separate from algebraic factors.',
      },
    ],
    faqs: [
      {
        question: 'What grade level is High School Algebra I designed for?',
        answer:
          'Most students take Algebra I in 8th or 9th grade (ages 13 to 15), depending on when they finish Pre-Algebra and linear equations. Self-learners and older students reviewing core algebra for standardized tests or GCSE Higher exams also start here.',
      },
      {
        question: 'What skills should a student master before starting Algebra I?',
        answer:
          'Comfort with negative numbers, fractions, integer exponent rules, combining like terms, and solving multi-step linear equations makes Algebra I much smoother. Reviewing coordinate slope and $y = mx + b$ beforehand also pays off immediately in Unit 1 and Unit 2.',
      },
      {
        question: 'Why does Algebra I teach three different forms of a quadratic equation?',
        answer:
          'Each form answers a different question at a glance: standard form shows the y-intercept and opening direction, factored form reveals the x-intercepts immediately, and vertex form displays the turning point directly without extra calculation.',
      },
      {
        question:
          'How do students know whether to model data with a linear or exponential function in Algebra I?',
        answer:
          'Check how outputs change over equal input steps. If the output adds or subtracts the same fixed amount each step, the pattern is linear; if it multiplies by a constant ratio or percentage each step, the pattern is exponential.',
      },
    ],
  },
  'euclidean-geometry': {
    courseSlug: 'euclidean-geometry',
    updatedAt: '2026-12-21',
    seoTitle: 'Euclidean Geometry (High School): Math Syllabus | StudyTree',
    seoDescription:
      'Free High School Euclidean Geometry syllabus: axioms, rigid transformations, triangle congruence proofs, circle theorems, and 3D solid scaling.',
    excerpt:
      'Euclidean Geometry trains students to move beyond measuring diagrams by eye and build watertight logical arguments from clear definitions and postulates. Covering standard High School Geometry, this syllabus connects rigid motions and dilations to triangle proofs, quadrilaterals, circle theorems, coordinate circles, and 3D solid geometry.',
    typicalAgeRange: '14-18',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Axioms, definitions, postulates, and angle relationships',
        description:
          'Establish the building blocks of deductive proof using points, lines, planes, segment and angle postulates, vertical angles, and parallel lines cut by a transversal.',
      },
      {
        unitNumber: 2,
        title: 'Rigid transformations, dilations, and transformational reasoning',
        description:
          'Analyze translations, rotations, and reflections as distance- and angle-preserving rigid motions, and use dilations with scale factors to define geometric similarity rigorously.',
      },
      {
        unitNumber: 3,
        title: 'Triangle congruence and similarity proofs',
        description:
          'Prove triangles congruent with SSS, SAS, ASA, AAS, and HL, prove similarity with AA, SAS, and SSS, and organize two-column, paragraph, and flow proofs cleanly.',
      },
      {
        unitNumber: 4,
        title: 'Properties and proofs of quadrilaterals',
        description:
          'Derive and apply side, angle, and diagonal properties across parallelograms, rectangles, rhombi, squares, trapezoids, and kites, including coordinate verification.',
      },
      {
        unitNumber: 5,
        title: 'Circle theorems and coordinate circle equations',
        description:
          'Prove relationships involving central and inscribed angles, chords, tangents, secants, and arc length, and write circle equations $(x - h)^2 + (y - k)^2 = r^2$ on the coordinate plane.',
      },
      {
        unitNumber: 6,
        title: "Three-dimensional solids, Cavalieri's Principle, and scaling laws",
        description:
          "Slice solids into 2D cross-sections, justify volume formulas for prisms, cylinders, pyramids, cones, and spheres using Cavalieri's Principle, and apply $k^2$ area and $k^3$ volume scaling.",
      },
    ],
    milestones: [
      'Constructs valid deductive proofs (two-column, paragraph, or flow) where every claim follows explicitly from given premises, definitions, or proved theorems.',
      'Uses rigid motions and dilations to explain why triangle congruence and similarity shortcuts work and when SSA or AAA fail.',
      'Applies inscribed-angle, tangent, and secant theorems alongside coordinate circle equations to solve multi-step geometric problems.',
      'Computes surface area and volume for 3D solids and predicts how scaling linear dimensions by factor $k$ changes surface area by $k^2$ and volume by $k^3$.',
    ],
    misconceptions: [
      {
        title: 'Assuming Side-Side-Angle (SSA) guarantees triangle congruence',
        explanation:
          'Matching two sides and a non-included angle does not lock down a single triangle because the swinging opposite side can often cross the base at two different points, creating one acute and one obtuse triangle with identical SSA measurements.',
      },
      {
        title: 'Confusing similar triangles with congruent triangles',
        explanation:
          'Learners sometimes set corresponding sides equal in similar figures instead of forming ratios. Similar figures keep identical angle measures, while every side length scales uniformly by a constant ratio $k$.',
      },
      {
        title: 'Assuming lines are parallel or perpendicular because a diagram looks that way',
        explanation:
          'Geometry diagrams are sketches, not measured blueprints. Unless a right-angle square, parallel arrows, or written givens state a property, a visual hunch cannot be cited as a step in a proof.',
      },
      {
        title: 'Expecting area and volume to scale linearly with side length',
        explanation:
          'Doubling every edge of a cube does not double its volume. Because area multiplies two lengths and volume multiplies three, scaling linear dimensions by $k$ multiplies surface area by $k^2$ and volume by $k^3$.',
      },
    ],
    faqs: [
      {
        question: 'Should a student take Euclidean Geometry before or after Algebra II?',
        answer:
          'Most high schools place Euclidean Geometry right after Algebra I (usually 9th or 10th grade) and before Algebra II. Algebra I supplies the linear and quadratic equation skills needed for coordinate geometry and circle equations, while Geometry builds proof and visual reasoning needed before Trigonometry.',
      },
      {
        question: 'Why does High School Euclidean Geometry spend so much time on formal proofs?',
        answer:
          'Geometric proofs teach how to justify a conclusion step by step from explicit assumptions rather than relying on examples that happen to look right. That deductive structure carries directly into Trigonometry identities, Calculus theorems, and computer science logic.',
      },
      {
        question: 'Why are SSA and AAA not valid triangle congruence theorems?',
        answer:
          'AAA fixes the shape of a triangle but not its size, so two triangles with the same three angles can be scaled copies rather than congruent. SSA leaves the swinging third side free to form two distinct non-congruent triangles in the ambiguous case.',
      },
      {
        question:
          'How does transformational geometry fit with traditional two-column Euclidean proofs?',
        answer:
          'Rigid motions (translations, rotations, reflections) give a precise definition of congruence: two figures are congruent if one maps onto the other with no stretching. Once the core triangle criteria are grounded in transformations, synthetic two-column and paragraph proofs become shorter and easier to follow.',
      },
    ],
  },
  'algebra-ii': {
    courseSlug: 'algebra-ii',
    updatedAt: '2026-12-21',
    seoTitle: 'Algebra II (High School): Open Math Syllabus | StudyTree',
    seoDescription:
      'Free High School Algebra II syllabus covering complex numbers, higher-degree polynomials, rational asymptotes, logarithms, and geometric series.',
    excerpt:
      'Algebra II expands the number system to complex numbers and explores richer function families whose graphs bend, break at asymptotes, or invert exponential growth. Equivalent to High School Algebra 2 and core IB Math AA algebra, this syllabus connects polynomial factorization, rational and radical equations, logarithms, and finite or convergent infinite series.',
    typicalAgeRange: '14-18',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Complex numbers and the complex plane',
        description:
          'Perform arithmetic with complex numbers $a + bi$, divide using complex conjugates, solve quadratics with negative discriminants, and plot complex values geometrically on the Argand plane.',
      },
      {
        unitNumber: 2,
        title: 'Higher-degree polynomials and the Fundamental Theorem of Algebra',
        description:
          'Analyze end behavior and root multiplicity, divide polynomials with long and synthetic division, apply the Rational Root Theorem, and factor higher-degree polynomials over the complex numbers.',
      },
      {
        unitNumber: 3,
        title: 'Rational functions, asymptotes, and discontinuities',
        description:
          'Identify domain restrictions, distinguish vertical asymptotes from removable holes, find horizontal and slant asymptotes from leading terms, and solve rational equations.',
      },
      {
        unitNumber: 4,
        title: 'Radical equations and extraneous solutions',
        description:
          'Simplify expressions with rational exponents and nth roots, graph square-root and cube-root functions, and solve radical equations while testing every candidate for extraneous roots.',
      },
      {
        unitNumber: 5,
        title: 'Exponential and logarithmic functions and models',
        description:
          'Define logarithms as inverses of exponential functions, prove and apply product, quotient, power, and change-of-base laws, and solve exponential growth, decay, and compound models.',
      },
      {
        unitNumber: 6,
        title: 'Sequences, sigma notation, geometric series, and binomial expansion',
        description:
          'Write explicit and recursive rules for arithmetic and geometric sequences, evaluate finite partial sums in sigma notation, sum convergent infinite geometric series $S = \\frac{a}{1 - r}$ for $|r| < 1$, and expand powers with the Binomial Theorem.',
      },
    ],
    milestones: [
      'Factors higher-degree polynomials completely over the complex numbers using synthetic division, the Rational Root Theorem, and conjugate pairs.',
      'Sketches rational functions accurately by locating intercepts, removable holes, vertical asymptotes, and horizontal or slant end behavior.',
      'Solves logarithmic, exponential, and radical equations analytically while rejecting extraneous solutions that violate original domain bounds.',
      'Uses sigma notation to compute finite sums, evaluates convergent infinite geometric series, and applies the Binomial Theorem to expand $(a + b)^n$.',
    ],
    misconceptions: [
      {
        title: 'Forgetting to check for extraneous solutions after squaring both sides',
        explanation:
          'Squaring both sides of an equation can turn a false statement like $-3 = 3$ into a true one, $9 = 9$. Plugging every candidate root back into the original radical or logarithmic equation immediately catches values that require a negative square root or a non-positive logarithm input.',
      },
      {
        title: 'Distributing logarithms across addition as log(x + y) = log(x) + log(y)',
        explanation:
          'Logarithms convert multiplication into addition, not addition into addition. Testing numbers makes the error obvious: $\\log_{10}(100 + 10)$ is just above 2, whereas $\\log_{10}(100) + \\log_{10}(10) = 2 + 1 = 3$, which corresponds to $10^3 = 1000$.',
      },
      {
        title: 'Mixing up vertical asymptotes, holes, and horizontal asymptotes',
        explanation:
          'Vertical asymptotes come from uncanceled zeros of the denominator, while canceled common factors create removable holes instead. Horizontal asymptotes describe long-run end behavior as $x \\to \\pm\\infty$ and come from comparing the leading terms of numerator and denominator.',
      },
      {
        title: 'Using the infinite geometric series formula when |r| >= 1',
        explanation:
          'Substituting $r = 2$ into $S = \\frac{a}{1 - r}$ produces a finite negative number even though $1 + 2 + 4 + 8 + \\dots$ grows without bound. The formula holds only when each new term shrinks toward zero, meaning $|r| < 1$.',
      },
    ],
    faqs: [
      {
        question: 'How does Algebra II build on Algebra I?',
        answer:
          'Algebra I focuses on linear, quadratic, and basic exponential functions over the real numbers. Algebra II generalizes those ideas to complex numbers, polynomials of degree 3 and higher, rational functions with asymptotes, logarithms, and discrete series.',
      },
      {
        question:
          'Why are complex numbers introduced in Algebra II if they do not appear on the real number line?',
        answer:
          'Without complex numbers, simple equations like $x^2 + 1 = 0$ have no solutions and polynomials cannot always be factored completely. Extending to $a + bi$ makes the Fundamental Theorem of Algebra work cleanly and lays the groundwork for trigonometry, signal processing, and engineering.',
      },
      {
        question: 'Why do radical and logarithmic equations create extraneous solutions?',
        answer:
          'Steps like squaring both sides or combining logarithms can widen the allowed domain of $x$ beyond what the original expression accepts. Because those steps are not always reversible, valid algebra can introduce candidate roots that fail when substituted back into the starting equation.',
      },
      {
        question: 'What courses come right after Algebra II?',
        answer:
          'Students usually move next into Trigonometry and Precalculus on the path toward Calculus, or branch into electives like Introductory Statistics, Discrete Mathematics, or Consumer and Financial Mathematics.',
      },
    ],
  },
  trigonometry: {
    courseSlug: 'trigonometry',
    updatedAt: '2026-12-21',
    seoTitle: 'Trigonometry (Unit Circle & Waves): Syllabus | StudyTree',
    seoDescription:
      'Free High School Trigonometry syllabus: right triangles, the unit circle, radians, periodic wave graphs, analytic identities, and inverse trig.',
    excerpt:
      'Trigonometry bridges geometry and calculus by extending right-triangle side ratios onto the unit circle so angles of any size produce smooth periodic waves. This syllabus builds fluent command of radians, wave transformations, analytic identities, oblique triangle laws, inverse trigonometric domains, and general trigonometric equations.',
    typicalAgeRange: '14-18',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Right-triangle ratios and special reference triangles',
        description:
          'Define sine, cosine, tangent, and their reciprocal ratios on right triangles, derive exact values for 30-60-90 and 45-45-90 triangles, and solve elevation and navigation problems.',
      },
      {
        unitNumber: 2,
        title: 'The unit circle, radian measure, and arc length',
        description:
          'Define radian angle measure as arc length divided by radius ($s = r\\theta$), locate exact $(\\cos\\theta, \\sin\\theta)$ coordinates across all four quadrants, and relate linear and angular speed.',
      },
      {
        unitNumber: 3,
        title: 'Trigonometric graphs, amplitude, period, and phase shift',
        description:
          'Graph all six trigonometric functions and model oscillating phenomena using $y = A\\sin(B(x - C)) + D$ by controlling amplitude, period, phase shift, and midline.',
      },
      {
        unitNumber: 4,
        title: 'Analytic trigonometric identities and angle formulas',
        description:
          'Verify and apply Pythagorean identities such as $\\sin^2\\theta + \\cos^2\\theta = 1$, even-odd and cofunction symmetries, and sum, difference, double-angle, and half-angle formulas.',
      },
      {
        unitNumber: 5,
        title: 'Oblique triangles, the Law of Sines, and the Law of Cosines',
        description:
          'Solve non-right triangles with the Law of Sines and Law of Cosines, test carefully for 0, 1, or 2 triangles in the ambiguous SSA case, and compute triangle area from included angles.',
      },
      {
        unitNumber: 6,
        title: 'Inverse trigonometric functions and solving trigonometric equations',
        description:
          'Restrict domains to define arcsin, arccos, and arctan with principal values, evaluate composite expressions like $\\sin(\\arctan x)$ via reference triangles, and find all solutions over $[0, 2\\pi)$ and the real line.',
      },
    ],
    milestones: [
      'Recalls and derives exact unit-circle values in radians across all four quadrants without relying on decimal calculator approximations.',
      'Sketches transformed sine, cosine, and tangent waves accurately and writes periodic equations directly from amplitude, period, phase shift, and midline.',
      'Proves trigonometric identities systematically and solves oblique triangles while handling the ambiguous SSA case correctly.',
      'Evaluates inverse trigonometric functions within their principal ranges and solves trigonometric equations over both bounded intervals and all real numbers.',
    ],
    misconceptions: [
      {
        title: 'Treating radians as an arbitrary angle label rather than a geometric ratio',
        explanation:
          'Degrees split a circle into 360 historical pieces, whereas 1 radian is the exact angle where arc length equals radius length (about 57.3 degrees). Seeing radians as the ratio arc length / radius explains why $s = r\\theta$ and calculus derivatives stay clean only in radians.',
      },
      {
        title: 'Confusing horizontal frequency B with vertical amplitude A in sin(Bx)',
        explanation:
          'Students often expect $\\sin(2x)$ to grow twice as tall as $\\sin(x)$. Because multiplying $x$ by 2 doubles how fast the angle advances, the wave finishes each full cycle in half the horizontal span, shrinking the period from $2\\pi$ to $\\pi$ without changing height.',
      },
      {
        title: 'Canceling a trigonometric function name as if it were a multiplied variable',
        explanation:
          'Writing $\\frac{\\sin(2x)}{x} = 2\\sin$ treats $\\sin$ as a separate algebraic factor instead of a function acting on the input $2x$. Keeping arguments locked inside parentheses emphasizes that $\\sin(2x)$ must be transformed using an identity, never stripped of its input.',
      },
      {
        title: 'Forgetting the restricted output range of arcsin, arccos, and arctan',
        explanation:
          "Because $\\sin(x)$ repeats endlessly, $\\arcsin(\\sin(\\frac{5\\pi}{6}))$ is not $\\frac{5\\pi}{6}$; it is $\\frac{\\pi}{6}$, the unique angle in $[-\\frac{\\pi}{2}, \\frac{\\pi}{2}]$ with the same sine. Checking each inverse function's principal range prevents silent quadrant errors.",
      },
    ],
    faqs: [
      {
        question: 'Why does Trigonometry switch from degrees to radians before Calculus?',
        answer:
          "Radians tie angle size directly to the circle's own radius so arc length is simply $s = r\\theta$ with no conversion constants. Later in Calculus, clean formulas like $\\frac{d}{dx}[\\sin(x)] = \\cos(x)$ hold true only when angles are measured in radians.",
      },
      {
        question: 'Do students need both Euclidean Geometry and Algebra II before Trigonometry?',
        answer:
          'Yes, both courses contribute directly. Geometry supplies right-triangle similarity, special triangles, and circle arcs, while Algebra II provides function transformations, inverse functions, and algebraic manipulation needed to prove identities.',
      },
      {
        question: 'What is the ambiguous case of the Law of Sines in Trigonometry?',
        answer:
          'When you know two sides and a non-included acute angle (SSA), the opposite side might be too short to close a triangle, just right to form one right triangle, or long enough to intersect the base in two places, producing both an acute and an obtuse triangle solution.',
      },
      {
        question: 'Why does sin^(-1)(x) mean inverse sine rather than 1 / sin(x)?',
        answer:
          'The superscript $-1$ on a function name denotes the inverse function, just like $f^{-1}(x)$ in algebra, whereas the reciprocal $\\frac{1}{\\sin(x)}$ has its own name, cosecant ($\\csc(x)$). Writing $\\arcsin(x)$ removes the notation ambiguity completely.',
      },
    ],
  },
  precalculus: {
    courseSlug: 'precalculus',
    updatedAt: '2026-12-21',
    seoTitle: 'Precalculus (AP & High School): Math Syllabus | StudyTree',
    seoDescription:
      'Free High School Precalculus syllabus aligned with AP Precalculus: polar curves, parametric motion, conic sections, vectors, matrices, and limits.',
    excerpt:
      "Precalculus unifies advanced function analysis with new coordinate systems, geometry, and linear algebra so students enter calculus with strong structural intuition. Aligned with AP Precalculus and college-preparatory analytic geometry, this syllabus covers polar curves, De Moivre's Theorem, parametric trajectories, conic sections, vectors, matrices, and informal limits.",
    typicalAgeRange: '14-18',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Composite, inverse, and piecewise functions',
        description:
          'Build and decompose composite functions $f(g(x))$, verify inverse pairs algebraically and graphically, analyze piecewise behavior, and track domain and range under chained transformations.',
      },
      {
        unitNumber: 2,
        title: 'Polar coordinates, polar curves, and complex numbers in polar form',
        description:
          "Convert between Cartesian $(x, y)$ and polar $(r, \\theta)$ coordinates, sketch rose curves, cardioids, and limacons, write complex numbers as $r(\\cos\\theta + i\\sin\\theta)$, and apply De Moivre's Theorem for powers and nth roots.",
      },
      {
        unitNumber: 3,
        title: 'Parametric equations and planar motion',
        description:
          'Describe 2D trajectories with $x(t)$ and $y(t)$, track orientation and speed as time $t$ advances, model projectile motion, and eliminate parameters carefully without losing domain bounds.',
      },
      {
        unitNumber: 4,
        title: 'Conic sections: parabolas, ellipses, and hyperbolas',
        description:
          'Connect geometric locus definitions (focus, directrix, and eccentricity) to shifted standard equations of parabolas, ellipses, and hyperbolas, including foci, vertices, and asymptotes.',
      },
      {
        unitNumber: 5,
        title: 'Vectors, matrices, and 2D linear transformations',
        description:
          'Compute dot products, projections, and orthogonal decompositions for vectors in 2D and 3D, perform matrix operations, evaluate $2 \\times 2$ and $3 \\times 3$ determinants and inverses, solve linear systems, and interpret $2 \\times 2$ matrices as geometric transformations.',
      },
      {
        unitNumber: 6,
        title: 'Informal limits and instantaneous rate of change foundations',
        description:
          'Estimate one-sided and two-sided limits numerically and graphically, classify jump, infinite, and removable discontinuities, and connect average secant slopes to instantaneous tangent slopes.',
      },
    ],
    milestones: [
      "Converts equations fluidly among Cartesian, polar, and parametric forms and applies De Moivre's Theorem to compute powers and nth roots of complex numbers.",
      'Identifies, graphs, and writes equations for shifted parabolas, ellipses, and hyperbolas directly from foci, vertices, eccentricity, or completing the square.',
      'Uses vector dot products, projections, matrix multiplication, determinants, and inverses to model geometric transformations and solve linear systems.',
      'Evaluates one-sided and two-sided limits informally from graphs, tables, and algebraic simplifications to prepare for formal Differential Calculus.',
    ],
    misconceptions: [
      {
        title: 'Plotting negative polar radii in the wrong quadrant',
        explanation:
          'Learners often plot $(-3, \\frac{\\pi}{4})$ in Quadrant I as if $r$ were positive. A negative radius means facing toward angle $\\frac{\\pi}{4}$ and walking 3 units backward through the origin, landing at angle $\\frac{5\\pi}{4}$ in Quadrant III.',
      },
      {
        title: 'Losing domain and direction when eliminating a parameter t',
        explanation:
          'Eliminating $t$ from $x = \\cos(t)$ and $y = \\sin(t)$ yields $x^2 + y^2 = 1$, which describes the entire unit circle. If $t$ is restricted to $[0, \\pi]$, however, the particle only traces the upper semicircle from $(1, 0)$ to $(-1, 0)$, so bounds and orientation must stay attached.',
      },
      {
        title: 'Swapping a/b and b/a for hyperbola asymptote slopes',
        explanation:
          'Memorizing whether the asymptote slope is $\\pm\\frac{b}{a}$ or $\\pm\\frac{a}{b}$ breaks down as soon as a hyperbola opens vertically instead of horizontally. Sketching the central rectangle of width 2*(horizontal radius) and height 2*(vertical radius) shows that the asymptotes always have slope $\\pm$ (rise / run) through its corners.',
      },
      {
        title: 'Assuming matrix multiplication is commutative like ordinary numbers',
        explanation:
          'Because geometric transformations such as a rotation followed by a reflection do not match the reverse order, $AB$ generally differs from $BA$. Checking inner dimensions and preserving multiplication order keeps matrix algebra valid.',
      },
    ],
    faqs: [
      {
        question: 'How does this Precalculus syllabus compare to AP Precalculus?',
        answer:
          "It covers the core advanced-function, polar, parametric, conic, vector, and matrix topics found in AP Precalculus and college precalculus courses, while assuming Trigonometry is already in place so learners can go deeper into De Moivre's Theorem, 3D vectors, and limit foundations.",
      },
      {
        question:
          'Why does Precalculus teach polar coordinates and parametric equations before Calculus?',
        answer:
          'Many real curves, such as planetary orbits, spiral arms, and projectile paths, fail the vertical line test or look awkward as $y = f(x)$. Learning polar and parametric descriptions in Precalculus lets students compute arc length, velocity vectors, and polar areas smoothly in Integral Calculus.',
      },
      {
        question: 'Can a strong Algebra II student skip Precalculus and jump straight to Calculus?',
        answer:
          'Skipping Precalculus usually causes friction inside Calculus, where algebra, inverse functions, trigonometry, and curve analysis happen inside every single problem. A thorough Precalculus pass makes Differential and Integral Calculus far less stressful.',
      },
      {
        question: 'Why are vectors and matrices included in High School Precalculus?',
        answer:
          'Vectors capture magnitude and direction for physics and multivariable geometry, while $2 \\times 2$ matrices show how linear transformations stretch, shear, and rotate space. Seeing both in Precalculus prepares students for AP Physics, Linear Algebra, and Multivariable Calculus.',
      },
    ],
  },
  'differential-calculus': {
    courseSlug: 'differential-calculus',
    updatedAt: '2026-12-21',
    seoTitle: 'Differential Calculus (Calc 1 / AP AB): Syllabus | StudyTree',
    seoDescription:
      "Free Single-Variable Differential Calculus syllabus covering limits, derivative rules, kinematics, linearization, L'Hopital's Rule, and optimization.",
    excerpt:
      'Single-Variable Differential Calculus studies how continuously changing quantities behave up close, turning intuitive slopes and speeds into exact mathematical tools. Together with the core integration units of Integral Calculus, this syllabus aligns with university Calculus 1, AP Calculus AB, IB Math AA, and A-Level Mathematics.',
    typicalAgeRange: '14-18',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Limits, continuity, and the Intermediate Value Theorem',
        description:
          'Evaluate finite, one-sided, and infinite limits algebraically and via the Squeeze Theorem, verify continuity at a point and on intervals, and apply the Intermediate Value Theorem to locate roots.',
      },
      {
        unitNumber: 2,
        title: 'The derivative as a limit and differentiability',
        description:
          "Define $f'(x) = \\lim_{h \\to 0} \\frac{f(x + h) - f(x)}{h}$ as the limit of secant slopes, interpret derivatives as instantaneous rates of change, and distinguish continuity from differentiability at corners, cusps, and vertical tangents.",
      },
      {
        unitNumber: 3,
        title: 'Core differentiation rules, implicit, and inverse derivatives',
        description:
          "Master the power, product, quotient, and chain rules alongside implicit differentiation, logarithmic differentiation, and the inverse-function derivative rule $(f^{-1})'(y) = \\frac{1}{f'(f^{-1}(y))}$.",
      },
      {
        unitNumber: 4,
        title: 'Derivatives of exponential, logarithmic, and trigonometric functions',
        description:
          'Derive and apply differentiation formulas for $e^x$, $a^x$, $\\ln(x)$, all six trigonometric functions, and inverse trigonometric functions such as $\\arcsin(x)$ and $\\arctan(x)$.',
      },
      {
        unitNumber: 5,
        title: "Motion, related rates, local linearization, and L'Hopital's Rule",
        description:
          "Connect position, velocity, and acceleration in straight-line motion, solve coupled related-rates problems, build tangent-line approximations $L(x) = f(a) + f'(a)(x - a)$, and resolve $\\frac{0}{0}$ or $\\frac{\\infty}{\\infty}$ limits with L'Hopital's Rule.",
      },
      {
        unitNumber: 6,
        title: 'Mean Value Theorem, curve sketching, and optimization',
        description:
          'Apply the Extreme Value and Mean Value Theorems, use first and second derivative tests to map intervals of increase, concavity, and inflection points, and solve constrained optimization problems.',
      },
    ],
    milestones: [
      'Evaluates limits rigorously, determines continuity, and justifies root existence or average-to-instantaneous slope guarantees with the IVT and MVT.',
      'Differentiates composite, implicit, logarithmic, transcendental, and inverse functions accurately using the chain, product, and quotient rules.',
      "Uses local linearization to estimate nearby function values and applies L'Hopital's Rule only after confirming a genuine indeterminate form.",
      'Solves straight-line kinematics, related rates, complete curve sketching, and constrained optimization problems with clear physical units.',
    ],
    misconceptions: [
      {
        title: 'Treating the derivative of a product as the product of the derivatives',
        explanation:
          "Assuming $(fg)' = f'g'$ misses how both changing factors contribute to total change. Picturing an expanding rectangle of length $u$ and width $v$ shows that small changes add two border strips, $u\\,dv + v\\,du$, rather than just the tiny corner $du\\,dv$.",
      },
      {
        title: 'Claiming a sharp corner has derivative zero because it is a minimum',
        explanation:
          'Functions like $|x|$ hit a clear minimum at $x = 0$, yet the slope approaches $-1$ from the left and $+1$ from the right. Because the two one-sided derivative limits disagree, the derivative does not exist there, even though the function is continuous.',
      },
      {
        title: 'Plugging in snapshot numbers before differentiating in related rates',
        explanation:
          'If a ladder slides down a wall and you substitute its height at a single instant before taking $\\frac{d}{dt}$, that changing height turns into a constant whose derivative becomes 0. Keep every varying quantity as a variable until after differentiating with respect to time.',
      },
      {
        title: "Applying L'Hopital's Rule to limits that are not indeterminate",
        explanation:
          "Differentiating numerator and denominator on a limit like $\\frac{x + 2}{x + 1}$ as $x \\to 0$ gives 1 instead of the true limit 2. Always verify an indeterminate form such as $\\frac{0}{0}$ or $\\frac{\\infty}{\\infty}$ before invoking L'Hopital's Rule.",
      },
    ],
    faqs: [
      {
        question: 'How does Differential Calculus map to university Calculus 1 and AP Calculus AB?',
        answer:
          "This course covers the entire differential half of Calculus 1 and AP Calculus AB: limits, continuity, every derivative rule, kinematics, related rates, linearization, L'Hopital's Rule, and optimization. Pairing it with Units 1, 2, and 4 of Integral Calculus completes a full AP Calculus AB or Calculus 1 sequence.",
      },
      {
        question: 'Why does the chain rule trip up so many new Differential Calculus students?',
        answer:
          'The chain rule requires seeing a formula as layered outside and inside functions, such as $\\sin(3x^2 + 1)$, and multiplying by the inner derivative at every layer. Writing the outer shell with an empty box before differentiating the inner expression keeps each factor accounted for.',
      },
      {
        question: 'Can a function be continuous at a point without being differentiable there?',
        answer:
          'Yes. Continuity only requires an unbroken graph with no jump or hole, whereas differentiability requires a single well-defined tangent slope when you zoom in. Sharp corners like $|x|$, cusps like $x^{2/3}$, and vertical tangents like $x^{1/3}$ are continuous at $x = 0$ yet non-differentiable.',
      },
      {
        question: 'What is local linearization, and why is it useful in Differential Calculus?',
        answer:
          "Zooming in closely on any smooth curve makes it look almost straight, so its tangent line $L(x) = f(a) + f'(a)(x - a)$ approximates values near $x = a$ with simple arithmetic. Linearization is also the first-order case of Taylor polynomials studied in Integral Calculus.",
      },
    ],
  },
  'integral-calculus': {
    courseSlug: 'integral-calculus',
    updatedAt: '2026-12-21',
    seoTitle: 'Integral Calculus & Series (Calc 2 / AP BC) | StudyTree',
    seoDescription:
      'Free Integral Calculus and Series syllabus for Calculus 2 and AP Calc BC: Riemann sums, FTC, separable ODEs, integration methods, and Taylor series.',
    excerpt:
      'Single-Variable Integral Calculus turns tiny slices into accumulated totals, links differentiation and integration through the Fundamental Theorem of Calculus, and extends functions into infinite Taylor series. Together with Differential Calculus, this syllabus covers university Calculus 1 and Calculus 2, AP Calculus BC, IB Math AA HL, and A-Level Further Mathematics.',
    typicalAgeRange: '14-18',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Riemann sums and the definite integral',
        description:
          'Approximate signed area and net accumulation with left, right, midpoint, and trapezoidal sums, then pass to the limit of partitions to define the definite integral $\\int_a^b f(x)\\,dx$.',
      },
      {
        unitNumber: 2,
        title: 'The Fundamental Theorem of Calculus and separable differential equations',
        description:
          "Connect accumulation functions and antiderivatives with FTC Parts 1 and 2, compute average values, interpret slope fields, solve separable ODEs, model logistic growth, and step solutions numerically with Euler's method.",
      },
      {
        unitNumber: 3,
        title: 'Integration techniques and improper integrals',
        description:
          'Evaluate challenging integrals using u-substitution, integration by parts, partial fraction decomposition, and trigonometric substitution, and determine convergence for improper integrals with infinite bounds or vertical asymptotes.',
      },
      {
        unitNumber: 4,
        title: 'Areas, volumes of solids, arc length, and physical work',
        description:
          'Compute area between curves, volume by known cross-sections, solids of revolution via disk, washer, and cylindrical shell methods, curve arc length, and continuous physical work.',
      },
      {
        unitNumber: 5,
        title: 'Parametric curves, planar vector motion, and polar calculus',
        description:
          'Compute first and second parametric derivatives $\\frac{dy}{dx}$ and $\\frac{d^2y}{dx^2}$, calculate planar speed and arc length from velocity vectors, find polar tangent slopes, and integrate polar areas $\\frac{1}{2}\\int r^2\\,d\\theta$.',
      },
      {
        unitNumber: 6,
        title: 'Infinite sequences, convergence tests, and Taylor series',
        description:
          'Test series with the nth-term, geometric, p-series, integral, comparison, alternating, ratio, and root tests, determine radius and interval of convergence for power series, and bound Taylor and Maclaurin approximations with the Lagrange error bound.',
      },
    ],
    milestones: [
      'Interprets definite integrals as signed accumulation via Riemann sums and applies both parts of the Fundamental Theorem of Calculus fluently.',
      'Selects and executes u-substitution, integration by parts, partial fractions, trig substitution, and improper-integral limit checks accurately.',
      'Sets up exact integrals for cross-sectional volumes, solids of revolution, parametric arc length, and polar curve areas.',
      'Determines convergence intervals for power series and constructs Taylor polynomials with explicit alternating or Lagrange error bounds.',
    ],
    misconceptions: [
      {
        title: 'Thinking an integral exists only when a closed-form antiderivative exists',
        explanation:
          'Many vital functions, such as $e^{-x^2}$ in probability, have no elementary antiderivative formula. Remembering that a definite integral is fundamentally the limit of Riemann sums clarifies why its value still exists and can be computed numerically to any precision.',
      },
      {
        title: 'Using pi * (R - r)^2 instead of pi * (R^2 - r^2) for washer volumes',
        explanation:
          'When revolving a region with an inner gap around an axis, squaring the thickness $(R - r)$ gives the area of a small solid circle rather than a hollow ring. Subtracting the inner circle from the outer circle gives the true cross-sectional washer area $\\pi(R^2 - r^2)$.',
      },
      {
        title: 'Assuming an infinite series converges just because its terms approach zero',
        explanation:
          'Seeing $a_n \\to 0$ is necessary for convergence, never sufficient. In the harmonic series $1 + \\frac{1}{2} + \\frac{1}{3} + \\frac{1}{4} + \\dots$, grouping terms into blocks of $\\frac{1}{2}$ shows that the partial sums climb past every finite bound even though $\\frac{1}{n} \\to 0$.',
      },
      {
        title: 'Forgetting to update definite integral limits during u-substitution',
        explanation:
          'When substituting $u = g(x)$ inside a definite integral, the original endpoints $a$ and $b$ belong to $x$, not $u$. Either transform the bounds immediately to $g(a)$ and $g(b)$, or substitute back into $x$ before evaluating.',
      },
    ],
    faqs: [
      {
        question:
          'How does Integral Calculus and Series align with AP Calculus AB, AP Calculus BC, and Calculus 2?',
        answer:
          'Units 1, 2, and 4 cover the integral topics tested in AP Calculus AB and standard university Calculus 1. Adding Units 3, 5, and 6 (advanced integration techniques, improper integrals, parametric and polar calculus, and Taylor series) completes the full AP Calculus BC and university Calculus 2 curriculum.',
      },
      {
        question: 'Why is the Fundamental Theorem of Calculus split into two parts?',
        answer:
          'Part 1 proves that differentiating an area-so-far accumulation function recovers the original curve, while Part 2 uses that bridge to evaluate definite integrals by subtracting antiderivative values at the endpoints instead of taking Riemann sum limits by hand.',
      },
      {
        question:
          'Why do Calculus 2 and AP Calculus BC include infinite series and Taylor polynomials?',
        answer:
          'Taylor series rewrite transcendental functions like $\\sin(x)$, $\\cos(x)$, and $e^x$ as infinite polynomials that calculators, physics models, and differential equation solvers can approximate with guaranteed error bounds.',
      },
      {
        question: 'How do students decide which series convergence test to try first?',
        answer:
          'Start with the nth-term test to catch obvious divergence, check for geometric or p-series structure, use the alternating series test when signs flip, and reach for the ratio test whenever factorials or exponentials like $n!$ or $3^n$ appear.',
      },
    ],
  },
  'introductory-statistics': {
    courseSlug: 'introductory-statistics',
    updatedAt: '2026-12-21',
    seoTitle: 'Introductory Statistics (AP Stats): Syllabus | StudyTree',
    seoDescription:
      'Free High School Introductory Statistics syllabus aligned with AP Statistics: regression, study design, probability, resampling, and inference tests.',
    excerpt:
      'Introductory Statistics teaches learners how to collect trustworthy data, spot hidden confounding variables, and quantify uncertainty instead of relying on anecdotes. Aligned with AP Statistics, IB Math AI, and college introductory statistics, this syllabus bridges exploratory analysis, probability models, simulation resampling, and formal hypothesis testing.',
    typicalAgeRange: '14-18',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Exploratory data analysis, z-scores, normal models, and confounding',
        description:
          "Summarize shape, center, and spread with standard deviation and quartiles, standardize observations with z-scores under Normal models, and detect multivariate confounding including Simpson's Paradox.",
      },
      {
        unitNumber: 2,
        title: 'Bivariate regression, correlation, and residual diagnostics',
        description:
          "Measure linear association with Pearson's $r$, fit and interpret least-squares regression lines $\\hat{y} = b_0 + b_1 x$, inspect residual plots for non-linearity, and evaluate influential outliers.",
      },
      {
        unitNumber: 3,
        title: 'Sampling methods and randomized experimental design',
        description:
          'Compare simple random, stratified, and cluster sampling against voluntary bias, distinguish observational studies from randomized controlled experiments, and use blocking and blinding to isolate causation.',
      },
      {
        unitNumber: 4,
        title: 'Probability rules and discrete random variables',
        description:
          "Compute conditional probabilities and test independence with Bayes' tree diagrams, model Binomial and Geometric counts, and find the mean and variance of linear combinations of random variables.",
      },
      {
        unitNumber: 5,
        title: 'Sampling distributions, simulation, and the Central Limit Theorem',
        description:
          'Track how sample proportions and sample means vary from sample to sample, build intuition with bootstrap and randomization simulations, and apply the Central Limit Theorem to skewed populations.',
      },
      {
        unitNumber: 6,
        title: 'Confidence intervals, significance tests, and statistical power',
        description:
          'Construct and interpret confidence intervals and significance tests for one- and two-sample proportions and means ($z$ and $t$), chi-square tests, and regression slope, while weighing Type I/II errors and power.',
      },
    ],
    milestones: [
      'Analyzes univariate and bivariate datasets using normal models, least-squares regression, and residual diagnostics while flagging confounding or extrapolation.',
      'Designs unbiased sampling plans and randomized experiments and explains clearly when results support generalization or causal claims.',
      'Applies conditional probability, Binomial and Geometric models, and the Central Limit Theorem to predict sampling variability.',
      'Executes and interprets confidence intervals, t-tests, chi-square tests, and regression-slope inference with accurate plain-English p-value and error explanations.',
    ],
    misconceptions: [
      {
        title: 'Reading a p-value as the probability that the null hypothesis is true',
        explanation:
          'A p-value of 0.03 does not mean there is a 3% chance the null hypothesis is true or a 97% chance the alternative is true. It assumes the null hypothesis is true from the start and measures how likely it would be to get sample data at least as extreme by random chance alone.',
      },
      {
        title: 'Thinking a 95% confidence interval captures 95% of individual data points',
        explanation:
          'A confidence interval estimates a fixed population parameter such as the true mean, not the spread of individual people or items. The 95% describes the long-run capture rate of the method across repeated random samples.',
      },
      {
        title: 'Treating strong correlation as proof of cause and effect',
        explanation:
          'A high correlation near $r = 0.90$ shows that two variables move together linearly, not that one causes the other. A lurking third variable, such as seasonal temperature driving both ice cream sales and swimming rescues, can explain the pattern unless randomized experiments rule it out.',
      },
      {
        title: "Ignoring Simpson's Paradox when combining subgroups",
        explanation:
          'A trend that appears in every separate subgroup can reverse once the groups are pooled with unequal sample sizes. Checking subgroup breakdowns alongside overall totals prevents misleading aggregated conclusions.',
      },
    ],
    faqs: [
      {
        question: 'Does Introductory Statistics require Calculus, or is Algebra I enough?',
        answer:
          'Introductory Statistics and AP Statistics do not require Calculus. Solid Algebra I fluency (linear equations, square roots, percentages, and basic probability) is sufficient because the course emphasizes study design, conceptual probability, and statistical interpretation.',
      },
      {
        question:
          'What is the practical difference between an observational study and a randomized experiment in statistics?',
        answer:
          'An observational study records data without assigning treatments, so hidden confounding variables prevent clean causal proof. A randomized experiment assigns subjects randomly to treatment and control groups, balancing confounders on average so statistically significant differences can be linked to the treatment.',
      },
      {
        question: 'Why does the Central Limit Theorem matter so much in Introductory Statistics?',
        answer:
          'Real-world measurements such as income or wait times are often heavily skewed rather than bell-shaped. The Central Limit Theorem guarantees that for sufficiently large samples, the distribution of sample means becomes nearly normal, making $z$ and $t$ confidence intervals and hypothesis tests work reliably.',
      },
      {
        question: 'How should students explain a confidence level and a p-value in plain English?',
        answer:
          'Describe a 95% confidence level as the success rate of the interval procedure across many repeated random samples, and describe a p-value as the probability of seeing a result at least as extreme as the observed sample assuming the null hypothesis holds.',
      },
    ],
  },
  'discrete-mathematics': {
    courseSlug: 'discrete-mathematics',
    updatedAt: '2026-12-21',
    seoTitle: 'Discrete Mathematics (High School): Syllabus | StudyTree',
    seoDescription:
      'Free High School Discrete Mathematics syllabus covering propositional logic, set theory, permutations and combinations, graph theory, and induction.',
    excerpt:
      'Unlike calculus, which focuses on smooth continuous curves, Discrete Mathematics studies countable structures such as logical statements, finite sets, networks, and step-by-step proofs. Ideal for high school students interested in computer science, math competitions, or proof writing, this syllabus builds core mastery in truth tables, combinatorics, graph theory, and mathematical induction.',
    typicalAgeRange: '14-18',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: "Propositional logic, truth tables, and De Morgan's Laws",
        description:
          "Evaluate compound propositions with AND, OR, NOT, conditional, and biconditional operators, verify logical equivalence via truth tables, and negate statements cleanly using De Morgan's Laws.",
      },
      {
        unitNumber: 2,
        title: 'Elementary set theory, Cartesian products, and power sets',
        description:
          'Represent finite sets with set-builder notation and Venn diagrams, compute unions, intersections, complements, Cartesian products, and power sets, and prove basic set identities.',
      },
      {
        unitNumber: 3,
        title: 'Counting principles, permutations, combinations, and binomial coefficients',
        description:
          "Solve structured counting problems using the Multiplication Principle, permutations ${}_nP_r$, combinations $\\binom{n}{r}$, the Pigeonhole Principle, Pascal's Triangle, and the Binomial Theorem.",
      },
      {
        unitNumber: 4,
        title: 'Introduction to graph theory, paths, cycles, and coloring',
        description:
          "Model networks with vertices and edges, check degree conditions for Euler paths and circuits, contrast Hamiltonian cycles, explore planar graphs and Euler's formula, and find chromatic numbers.",
      },
      {
        unitNumber: 5,
        title: 'Recurrence relations and mathematical induction',
        description:
          'Model step-by-step growth with recurrence relations, establish base cases and inductive steps carefully, and write formal mathematical induction proofs for summation formulas and divisibility claims.',
      },
    ],
    milestones: [
      "Constructs truth tables and applies De Morgan's Laws and contrapositives to test equivalence and validate deductive arguments.",
      'Distinguishes ordered permutations from unordered combinations and uses the Pigeonhole Principle and binomial identities to solve finite counting problems.',
      'Analyzes graphs for Euler circuits, Hamiltonian paths, planarity, and vertex coloring to model scheduling and routing puzzles.',
      'Writes complete mathematical induction proofs with verified base cases and clear inductive transitions for closed-form sums and recurrences.',
    ],
    misconceptions: [
      {
        title: 'Using permutations when selection order does not change the outcome',
        explanation:
          'Choosing a 3-person committee from 10 students is unordered because picking Alice, Ben, and Cara forms the exact same committee in any sequence. Whenever rearrangements represent the same group, divide out the duplicate orderings and use combinations $\\binom{n}{r}$.',
      },
      {
        title: 'Thinking mathematical induction is circular reasoning',
        explanation:
          'Assuming the statement $P(k)$ holds in the inductive step can look like assuming the conclusion. In reality, you are proving an if-then bridge: if domino $k$ falls, domino $k + 1$ must fall too. Pairing that bridge with a verified base case $P(1)$ knocks down every domino in the infinite chain.',
      },
      {
        title: 'Confusing a conditional statement with its inverse or converse',
        explanation:
          'Knowing "If $P$, then $Q$" does not imply "If not $P$, then not $Q$" or "If $Q$, then $P$." Only the contrapositive, "If not $Q$, then not $P$," has the exact same truth table as the original implication.',
      },
      {
        title: 'Skipping the base case in a mathematical induction proof',
        explanation:
          'An inductive step alone can be completely valid even for a false claim, such as proving $n = n + 1$ implies $n + 1 = n + 2$. Without checking a true starting case like $P(1)$, the chain never actually gets off the ground.',
      },
    ],
    faqs: [
      {
        question:
          'Why is High School Discrete Mathematics especially valuable for computer science?',
        answer:
          'Computing runs on discrete building blocks: Boolean logic powers circuits and conditionals, sets and combinatorics underpin databases and algorithm counting, graphs model networks and maps, and induction proves that loops and recursive algorithms work for every input size.',
      },
      {
        question: 'When can a high school student take Discrete Mathematics?',
        answer:
          'Any student who has completed Algebra I can start Discrete Mathematics as an elective, often in 10th, 11th, or 12th grade alongside Geometry, Algebra II, Precalculus, or Calculus. It does not depend on trigonometry or calculus.',
      },
      {
        question:
          'What is the difference between an Euler circuit and a Hamiltonian cycle in graph theory?',
        answer:
          'An Euler circuit traverses every edge in a graph exactly once and returns to the start, which is easy to test by checking whether every vertex has even degree. A Hamiltonian cycle visits every vertex exactly once instead, a problem with no simple degree shortcut.',
      },
      {
        question: 'Why is a conditional statement "If P, then Q" considered true when P is false?',
        answer:
          'Think of "If $P$, then $Q$" as a promise: "If it rains, I will bring an umbrella." If it stays sunny ($P$ is false), you never broke your promise whether you carried an umbrella or not, so logic records the implication as vacuously true.',
      },
    ],
  },
  'consumer-financial-math': {
    courseSlug: 'consumer-financial-math',
    updatedAt: '2026-12-21',
    seoTitle: 'Consumer & Financial Math: High School Syllabus | StudyTree',
    seoDescription:
      'Free High School Consumer and Financial Mathematics syllabus: compound interest, annuities, mortgage amortization, debt payoff, taxes, and inflation.',
    excerpt:
      'Consumer and Financial Mathematics applies percentages, geometric series, and exponential functions to everyday money decisions students face as young adults. Covering personal finance and quantitative literacy, this syllabus demystifies compound interest, retirement annuities, fixed-rate loan amortization, revolving credit payoff, progressive tax brackets, and inflation.',
    typicalAgeRange: '14-18',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Simple, compound, and continuous interest models',
        description:
          'Contrast linear simple interest with periodic compound growth $A = P\\left(1 + \\frac{r}{n}\\right)^{nt}$ and continuous compounding $A = Pe^{rt}$, and compare nominal APR against effective annual yield (APY).',
      },
      {
        unitNumber: 2,
        title: 'Ordinary annuities, sinking funds, and retirement growth',
        description:
          'Model recurring monthly contributions as geometric series to compute future value for retirement accounts, college savings, and target sinking-fund deposits.',
      },
      {
        unitNumber: 3,
        title: 'Loan amortization schedules, mortgages, and auto loans',
        description:
          'Calculate fixed monthly loan payments, build month-by-month amortization tables showing how payments shift from mostly interest to mostly principal, and measure savings from extra principal payments.',
      },
      {
        unitNumber: 4,
        title: 'Revolving credit, daily balance interest, and debt payoff strategies',
        description:
          'Analyze credit card average daily balance interest and minimum-payment traps, then compare total interest cost and payoff timelines under debt snowball and debt avalanche strategies.',
      },
      {
        unitNumber: 5,
        title: 'Progressive income tax brackets and inflation discounting',
        description:
          'Compute marginal versus effective tax rates across tiered income brackets, separate nominal balances from real inflation-adjusted purchasing power, and build sustainable household budgets.',
      },
    ],
    milestones: [
      'Evaluates compound growth across different compounding frequencies and explains why effective annual yield exceeds stated APR when interest compounds more than once per year.',
      'Builds a multi-period loan amortization schedule by hand or spreadsheet and quantifies how loan term length and interest rate alter total borrowing cost.',
      'Compares debt snowball and debt avalanche payoff plans mathematically and calculates how minimum credit card payments prolong debt.',
      'Computes exact progressive income tax bills from bracket tables and discounts future nominal savings by inflation to estimate real purchasing power.',
    ],
    misconceptions: [
      {
        title: 'Believing a raise into a higher tax bracket reduces total take-home pay',
        explanation:
          'Progressive income taxes work like stacked buckets: only the income earned above a bracket threshold is taxed at the higher marginal rate, while earlier dollars stay taxed at the lower rates. Earning an extra raise therefore increases net after-tax income.',
      },
      {
        title: 'Assuming a fixed-rate mortgage splits interest and principal evenly each month',
        explanation:
          'Because monthly interest is charged on the entire remaining balance, early payments on a 30-year mortgage go overwhelmingly toward interest while reducing principal slowly. Principal reduction accelerates only in the later years as the balance shrinks.',
      },
      {
        title: "Treating future nominal dollars as having today's purchasing power",
        explanation:
          "Having 1,000,000 dollars saved 40 years from now sounds huge in today's prices, yet steady 3% annual inflation cuts real purchasing power by more than two-thirds over four decades. Discounting future balances by inflation reveals what those savings will actually buy.",
      },
      {
        title: 'Forgetting to divide the annual interest rate r by compounding periods n',
        explanation:
          'Applying 6% per month instead of $6\\% / 12 = 0.5\\%$ per month turns a modest annual rate into an unrealistic runaway balance. Always match both the rate per period ($r/n$) and the total number of periods ($nt$) to the same time unit.',
      },
    ],
    faqs: [
      {
        question:
          'What is the mathematical difference between APR and APY in Consumer and Financial Mathematics?',
        answer:
          'APR (Annual Percentage Rate) is the stated nominal yearly rate before accounting for intra-year compounding, while APY (Annual Percentage Yield) measures the true yearly growth after compounding is included. When a 6% APR compounds monthly, the effective APY is $\\left(1 + \\frac{0.06}{12}\\right)^{12} - 1$, or about 6.17%.',
      },
      {
        question:
          'Why does the debt avalanche method save more interest than the debt snowball method?',
        answer:
          'Debt avalanche directs extra payments to the balance with the highest interest rate first, minimizing the dollars accruing the steepest daily interest. Debt snowball targets the smallest balance first for quicker psychological wins, which can cost slightly more interest overall.',
      },
      {
        question:
          'How much algebra is needed to succeed in High School Consumer and Financial Mathematics?',
        answer:
          'Ratios, percentages, linear equations, and basic Algebra I exponential functions cover every formula in the course. Students learn how geometric series power annuity and mortgage formulas without needing calculus.',
      },
      {
        question:
          'Why does starting retirement contributions early outweigh contributing larger amounts later?',
        answer:
          "Compound growth multiplies over time exponentially, so early deposits earn interest on top of previous interest across many more compounding cycles. Even smaller regular contributions started in a person's twenties often outgrow larger monthly deposits started fifteen years later.",
      },
    ],
  },
};

export default STAGE_4_SYLLABI;
