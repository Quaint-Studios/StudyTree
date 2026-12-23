/**
 * Authored Open Syllabus entries for planned Stage 3 (Middle School) Mathematics courses.
 */

import type { MathCourseSyllabus } from '#lib/domain/curriculum/syllabi/types.ts';

export const STAGE_3_SYLLABI: Readonly<Record<string, MathCourseSyllabus>> = {
  'integers-rational-numbers': {
    courseSlug: 'integers-rational-numbers',
    updatedAt: '2026-12-21',
    seoTitle: 'Integers & Rational Numbers: Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 3 Integers and Rational Numbers syllabus for ages 11 to 14: negative operations, absolute value, repeating decimals, roots, and irrationals.',
    excerpt:
      'Extending arithmetic below zero turns numbers into directed quantities with both size and direction on the real number line. This syllabus builds fluent signed operations, absolute value, repeating-decimal conversions, square and cube roots, and rational bounds for irrational numbers.',
    typicalAgeRange: '11-14',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Negative numbers, opposites, and absolute value',
        description:
          'Model signed quantities using elevation, temperature, and account balances, pair opposites across zero, and interpret absolute value $|x|$ as distance from zero.',
      },
      {
        unitNumber: 2,
        title: 'Adding and subtracting signed integers and rationals',
        description:
          'Combine positive and negative integers, fractions, and decimals using number line displacement arrows and zero-pair counters so subtracting a negative makes intuitive sense.',
      },
      {
        unitNumber: 3,
        title: 'Multiplying and dividing signed rational numbers',
        description:
          'Build consistent sign rules across multiplication and division using pattern tables, opposite-of-an-opposite reasoning, and the distributive property to justify why $(-a)(-b) = ab$.',
      },
      {
        unitNumber: 4,
        title: 'Rational density and converting repeating decimals to fractions',
        description:
          'Explore why another rational number sits between any two fractions, classify terminating versus repeating decimals, and rewrite repeating decimals as exact ratios $\\frac{a}{b}$.',
      },
      {
        unitNumber: 5,
        title: 'Square roots, cube roots, and irrational numbers',
        description:
          'Solve $x^2 = p$ and $x^3 = p$ for exact perfect squares and cubes, distinguish irrational numbers like $\\sqrt{2}$ and $\\pi$ from rationals, and trap non-perfect roots between decimal bounds.',
      },
    ],
    milestones: [
      'Adds, subtracts, multiplies, and divides positive and negative integers, fractions, and decimals accurately.',
      'Interprets $|x|$ as unsigned distance from zero and explains why subtracting a negative increases a value.',
      'Converts repeating decimals into exact fractions and places signed rationals accurately on the number line.',
      'Evaluates perfect square and cube roots and bounds irrational roots such as $1.4 < \\sqrt{2} < 1.5$ without a calculator.',
    ],
    misconceptions: [
      {
        title: 'Assuming subtraction always produces a smaller number',
        explanation:
          'After years of whole-number arithmetic, students often claim $5 - (-3) = 2$. Modeling negative chips as debt shows that removing 3 debt chips raises net value by 3, yielding 8.',
      },
      {
        title: 'Memorizing "two negatives make a positive" without knowing when it applies',
        explanation:
          'Learners frequently misapply multiplication sign rules to addition and claim $(-4) + (-3) = +7$. Separating directional steps (moving left twice stays negative) from scaling and sign reversal in multiplication prevents cross-wire errors.',
      },
      {
        title: 'Treating absolute value as a sign flipper instead of distance from zero',
        explanation:
          'Students sometimes write $|5| = -5$ because they think absolute value means "change the sign." Asking "How many steps away from 0 is this point?" keeps both $|5|$ and $|-5|$ equal to 5.',
      },
      {
        title: 'Halving a number to find a square root or treating 3.14 as exact pi',
        explanation:
          'Evaluating $\\sqrt{16}$ as 8 confuses square roots with division by 2, while treating $\\pi = 3.14$ hides irrationality. Linking $\\sqrt{16}$ to the side length of a 4-by-4 square and zooming into decimal bounds clarifies both concepts.',
      },
    ],
    faqs: [
      {
        question: 'Why does a negative number times a negative number equal a positive number?',
        answer:
          'Multiplication by a negative reverses direction on the number line, or preserves the distributive property with zero. Think of walking backward (negative speed) on a video played in rewind (negative time): you move forward across the screen.',
      },
      {
        question: 'Why does subtracting a negative number like 5 - (-3) increase the value to 8?',
        answer:
          'Subtraction measures the change or removes a quantity. If you start with 5 dollars in credit and someone cancels a 3-dollar debt, your net balance rises by 3 to 8.',
      },
      {
        question: 'What is the difference between a rational number and an irrational number?',
        answer:
          'A rational number can be written as an exact ratio of two integers $\\frac{a}{b}$ (with $b \\ne 0$), so its decimal either stops or repeats forever. An irrational number like $\\sqrt{2}$ or $\\pi$ has a decimal expansion that continues forever without repeating.',
      },
      {
        question:
          'How do middle schoolers estimate a non-perfect square root like sqrt(20) without a calculator?',
        answer:
          'Bracket 20 between the nearest perfect squares, 16 ($4^2$) and 25 ($5^2$), so $\\sqrt{20}$ lies between 4 and 5. Testing $4.4^2 = 19.36$ and $4.5^2 = 20.25$ narrows $\\sqrt{20}$ rapidly to the tenths place.',
      },
    ],
  },
  'ratios-rates-proportions': {
    courseSlug: 'ratios-rates-proportions',
    updatedAt: '2026-12-21',
    seoTitle: 'Ratios, Rates & Proportions: Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 3 Ratios, Rates, and Proportions syllabus for ages 11 to 14: tape diagrams, unit rates, y = kx graphs, scale drawings, and percent change.',
    excerpt:
      'Proportional reasoning marks the shift from additive differences to multiplicative scaling across science, geometry, and everyday finance. This syllabus connects ratio tables, tape diagrams, and double number lines to unit rates, proportional graphs through $(0, 0)$, scale drawings, and multi-step percent problems.',
    typicalAgeRange: '11-14',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Part-to-part ratios, tape diagrams, and double number lines',
        description:
          'Distinguish part-to-part from part-to-whole ratios, generate equivalent ratios in ratio tables, and scale recipes or mixtures with tape diagrams and double number lines.',
      },
      {
        unitNumber: 2,
        title: 'Unit rates, speed, pricing, and dimensional conversions',
        description:
          'Compute unit rates including fractional rates, compare unit prices, model constant speed and density, and convert between measurement units using rate factors.',
      },
      {
        unitNumber: 3,
        title: 'Proportional relationships, y = kx, and graphs through the origin',
        description:
          'Identify the constant of proportionality $k = \\frac{y}{x}$ in tables, equations, and graphs, and verify why proportional graphs are straight lines passing through $(0, 0)$.',
      },
      {
        unitNumber: 4,
        title: 'Scale drawings, percent change, tax, and simple interest',
        description:
          'Solve multi-step proportional problems involving scale drawings and maps, percent increase and decrease, markups, discounts, commission, sales tax, and simple interest.',
      },
    ],
    milestones: [
      'Uses ratio tables, tape diagrams, and double number lines to solve part-to-part and part-to-whole problems.',
      'Computes and interprets unit rates with explicit units, including ratios of fractions.',
      'Distinguishes proportional relationships from non-proportional linear ones across tables, equations ($y = kx$), and graphs.',
      'Solves multi-step problems involving scale factors, percent increase or decrease, tax, discounts, and simple interest.',
    ],
    misconceptions: [
      {
        title: 'Adding instead of multiplying when scaling a ratio or rectangle',
        explanation:
          'If a 2-by-3 photo is enlarged to width 4, learners often add 2 to both sides and choose height 5 instead of doubling to 6. Comparing the stretched aspect ratio beside the true scaled photo shows why proportions preserve multiplicative ratios.',
      },
      {
        title: 'Thinking every straight-line graph represents a proportional relationship',
        explanation:
          'A gym membership with a sign-up fee plus monthly dues forms a straight line, yet it does not pass through $(0, 0)$. Checking whether 0 units cost 0 separates proportional lines ($y = kx$) from shifted linear lines ($y = mx + b$).',
      },
      {
        title: 'Flipping the numerator and denominator when finding a unit rate',
        explanation:
          'When asked for miles per gallon, students sometimes divide gallons by miles because gallons appeared first in the sentence. Writing explicit unit labels (miles divided by gallons) before dividing keeps the rate aligned with the question.',
      },
      {
        title: 'Treating a 20% increase followed by a 20% decrease as returning to the start',
        explanation:
          'Because the 20% decrease applies to the larger post-increase price, the final value ends up lower than the original. Tracking the changing base quantity ($1.20 \\times 0.80 = 0.96$) makes sequential percent changes transparent.',
      },
    ],
    faqs: [
      {
        question: 'How can you tell whether a table or graph shows a proportional relationship?',
        answer:
          'In a proportional relationship, the ratio $\\frac{y}{x}$ stays constant for every nonzero pair, and $x = 0$ always gives $y = 0$. On a graph, that produces a straight line passing directly through the origin $(0, 0)$.',
      },
      {
        question: 'Why does additive thinking fail when resizing a ratio or scale drawing?',
        answer:
          'Adding the same amount to both quantities changes their relative share: adding 2 to a 1:2 paint mix turns it into 3:4, which changes the color. Multiplying both terms by the same scale factor keeps the mixture or shape proportional.',
      },
      {
        question: 'What is the constant of proportionality k, and what does it mean on a graph?',
        answer:
          'The constant of proportionality $k$ equals $\\frac{y}{x}$ and represents the unit rate: how much $y$ increases for each 1-unit increase in $x$. On a graph of $y = kx$, the point $(1, k)$ displays that unit rate directly.',
      },
      {
        question:
          'Why does a 20% markup followed by a 20% discount not return to the original price?',
        answer:
          'The 20% markup is calculated on the original price, while the 20% discount is taken off the higher marked-up price. Since 20% of a larger number removes more than was added, you end up at 96% of the original price.',
      },
    ],
  },
  'pre-algebra-expressions': {
    courseSlug: 'pre-algebra-expressions',
    updatedAt: '2026-12-21',
    seoTitle: 'Pre-Algebra Expressions & Equations Syllabus | StudyTree',
    seoDescription:
      'Free Stage 3 Pre-Algebra syllabus for ages 11 to 14: variables, integer exponent laws, scientific notation, combining like terms, and balanced equations.',
    excerpt:
      'Pre-algebra shifts learners from computing single arithmetic answers to working with general symbolic structure. This syllabus introduces variables and terms, integer exponent laws and scientific notation, expression simplification with signed coefficients, and solving one- and two-step equations as balanced systems.',
    typicalAgeRange: '11-14',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Variables, constants, coefficients, and algebraic terms',
        description:
          'Read algebraic expressions structurally by identifying variables, numeric coefficients, constants, factors, and separate terms.',
      },
      {
        unitNumber: 2,
        title: 'Integer exponent laws and scientific notation',
        description:
          'Derive and apply product, quotient, power-of-a-power, zero-exponent ($a^0 = 1$), and negative-exponent ($a^{-n} = \\frac{1}{a^n}$) rules, then compare and compute with numbers in scientific notation ($c \\times 10^n$).',
      },
      {
        unitNumber: 3,
        title: 'Evaluating expressions with signed numbers and powers',
        description:
          'Substitute positive and negative rational values into algebraic expressions carefully using parentheses around negative inputs and order-of-operations rules.',
      },
      {
        unitNumber: 4,
        title: 'Distributive property and combining like terms',
        description:
          'Simplify multi-term expressions using algebra tiles and structural rules, including distributing negative coefficients such as $-2(x - 5)$ and merging like variable terms.',
      },
      {
        unitNumber: 5,
        title: 'One-step and two-step equations as balanced systems',
        description:
          'Treat the equal sign as a balance statement and isolate unknowns in one- and two-step linear equations by applying inverse operations equally to both sides.',
      },
      {
        unitNumber: 6,
        title: 'Translating word problems into expressions and equations',
        description:
          'Define a clear variable for an unknown quantity and translate real-world relationships into algebraic expressions and solvable equations.',
      },
    ],
    milestones: [
      'Applies integer exponent laws including zero and negative exponents and computes fluently in scientific notation.',
      'Simplifies linear expressions accurately using the distributive property with negative signs and like-term grouping.',
      'Solves one-step and two-step equations with signed rational numbers while verifying each solution by substitution.',
      'Translates everyday relationships into well-defined variables, algebraic expressions, and equations.',
    ],
    misconceptions: [
      {
        title: 'Reading 3x as concatenated digits (34 when x = 4)',
        explanation:
          'Used to place value where 3 beside 4 means 34, beginners sometimes replace $x$ inside $3x$ without multiplying. Expanding $3x$ into $x + x + x$ makes it clear that $3x$ means 3 times 4, or 12.',
      },
      {
        title: 'Thinking negative exponents create negative numbers (2^-3 = -8)',
        explanation:
          'A minus sign in an exponent looks like a negative sign in front of a number. Stepping down a power ladder ($2^3 = 8$, $2^2 = 4$, $2^1 = 2$, $2^0 = 1$, $2^{-1} = \\frac{1}{2}$, $2^{-2} = \\frac{1}{4}$) shows that each step divides by 2 and stays positive.',
      },
      {
        title: 'Using the equal sign as a "compute next" arrow (8 + 4 = 12 + 5 = 17)',
        explanation:
          'Treating "=" as an action button instead of a balance statement breaks algebraic reasoning because $8 + 4$ does not equal $12 + 5$. Checking that both sides hold the exact same value builds relational equality.',
      },
      {
        title: 'Dropping the negative sign on the second term when distributing',
        explanation:
          'When expanding $-2(x - 5)$, students often write $-2x - 10$ instead of $-2x + 10$. Reading the subtraction inside parentheses as adding $-5$ clarifies that $(-2) \\times (-5)$ equals $+10$.',
      },
    ],
    faqs: [
      {
        question: 'Why does any nonzero number raised to the zero power equal 1 instead of 0?',
        answer:
          'Follow the division pattern for powers: $2^3 = 8$, $2^2 = 4$, $2^1 = 2$. Each time the exponent drops by 1, you divide the value by 2, so $2^0$ must be 2 divided by 2, which is 1.',
      },
      {
        question: 'Why does a negative exponent like 2^-3 equal 1/8 instead of -8?',
        answer:
          'A negative exponent records repeated division by the base rather than a negative sign. Continuing the halving pattern below $2^0 = 1$ gives $2^{-1} = \\frac{1}{2}$, $2^{-2} = \\frac{1}{4}$, and $2^{-3} = \\frac{1}{8}$.',
      },
      {
        question: 'Why can you combine 3x + 5x into 8x, but you cannot combine 3x + 5?',
        answer:
          'In $3x + 5x$, both terms count copies of the same unknown unit $x$, so 3 copies plus 5 copies make 8 copies ($8x$). In $3x + 5$, the 5 is a plain constant without an $x$, so they represent different units unless you know what $x$ equals.',
      },
      {
        question: 'What makes a scientific notation number properly normalized?',
        answer:
          'In standard scientific notation $c \\times 10^n$, the leading factor $c$ must be at least 1 and strictly less than 10, while $n$ is an integer. A number like $42 \\times 10^5$ is rewritten as $4.2 \\times 10^6$ so magnitudes can be compared at a glance.',
      },
    ],
  },
  'linear-equations-inequalities': {
    courseSlug: 'linear-equations-inequalities',
    updatedAt: '2026-12-21',
    seoTitle: 'Linear Equations & Inequalities: Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 3 Linear Equations and Inequalities syllabus for ages 11 to 14: multi-step solving, solution types, number line graphs, and intro functions.',
    excerpt:
      'Solving linear equations and inequalities means transforming algebraic statements without changing their solution sets. This syllabus progresses from multi-step equations and special solution cases through inequality graphs, informal functions, qualitative graph stories, and two-line intersections.',
    typicalAgeRange: '11-14',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Multi-step linear equations with fractions and parentheses',
        description:
          'Simplify and solve multi-step linear equations by expanding parentheses, collecting like terms, and clearing fractional or decimal coefficients cleanly across every term.',
      },
      {
        unitNumber: 2,
        title: 'Variables on both sides: one, none, or infinite solutions',
        description:
          'Solve equations of the form $a(x + b) = cx + d$ and classify outcomes into a unique solution, a contradiction with no solution (such as $0 = 5$), or an identity true for all real numbers ($0 = 0$).',
      },
      {
        unitNumber: 3,
        title: 'Linear inequalities and sign reversal under negative scaling',
        description:
          'Solve one- and multi-step linear inequalities, understanding why adding or scaling by positives preserves order while multiplying or dividing by a negative reverses the inequality symbol.',
      },
      {
        unitNumber: 4,
        title: 'Graphing inequality solution sets on number lines',
        description:
          'Represent infinite solution intervals on real number lines using open circles for strict inequalities ($<$, $>$) and closed circles for inclusive bounds ($\\le$, $\\ge$).',
      },
      {
        unitNumber: 5,
        title: 'Informal functions, nonlinear comparisons, and two-line intersections',
        description:
          'Apply the one-output-per-input function rule across tables and graphs, contrast linear ($y = mx + b$) against nonlinear patterns, sketch qualitative story graphs, and interpret where two lines cross as a shared solution.',
      },
    ],
    milestones: [
      'Solves multi-step linear equations with variables on both sides, parentheses, and rational coefficients.',
      'Explains the difference between a unique solution, an identity (infinitely many solutions), and a contradiction (no solution).',
      'Solves linear inequalities with negative coefficients and graphs open or closed ray intervals on a number line.',
      'Distinguishes functions from non-functions, separates linear from nonlinear tables, and interprets two-line intersections.',
    ],
    misconceptions: [
      {
        title: 'Forgetting to flip the inequality sign when dividing by a negative',
        explanation:
          'Learners often solve $-2x > 6$ as $x > -3$ without testing a point. Plugging $x = 0$ into the original inequality yields $0 > 6$ (false), proving the direction must reverse to $x < -3$.',
      },
      {
        title: 'Misreading 0 = 0 as "x equals 0" or confusing it with no solution',
        explanation:
          'When $x$ cancels out completely, students often panic and guess $x = 0$. Checking truth value resolves both cases: $0 = 0$ is true for every number (infinitely many solutions), whereas $0 = 5$ is never true (no solution).',
      },
      {
        title: 'Clearing fractions on only one side of an equation',
        explanation:
          'When multiplying an equation by a common denominator to remove fractions, students sometimes forget to multiply whole-number terms on the same or opposite side. Distributing the multiplier to every single term preserves balance.',
      },
      {
        title: 'Reading a distance-vs-time graph as a drawing of a physical hill',
        explanation:
          'On a distance-time graph, a flat horizontal segment means standing still, not walking along a flat road, and two different inputs sharing one output still form a valid function. Pairing motion animations with graph tracing clears up both confusions.',
      },
    ],
    faqs: [
      {
        question:
          'Why do you flip the inequality symbol when multiplying or dividing by a negative number?',
        answer:
          'Multiplying by a negative reflects the entire number line across zero, reversing which number sits to the right. For example, $2 < 5$ is true, but multiplying both sides by $-1$ places $-2$ to the right of $-5$, so $-2 > -5$.',
      },
      {
        question:
          'What does it mean when the variable disappears and an equation simplifies to 0 = 0 or 0 = 5?',
        answer:
          'If you get a true statement like $0 = 0$, both sides were equivalent from the start and every real number solves the equation. If you get a false statement like $0 = 5$, no number can make the two sides equal, so there is no solution.',
      },
      {
        question: 'Can a mathematical function assign the same output to two different inputs?',
        answer:
          'Yes. The function rule only requires that each single input produces exactly one predictable output. Two different students can earn the same quiz score, whereas one input producing two conflicting outputs is not a function.',
      },
      {
        question: 'What does the intersection point of two graphed linear equations represent?',
        answer:
          'Every point on a line satisfies that line equation, so the exact point $(x, y)$ where two lines cross is the single pair of coordinates that makes both equations true at the same time.',
      },
    ],
  },
  'coordinate-geometry': {
    courseSlug: 'coordinate-geometry',
    updatedAt: '2026-12-21',
    seoTitle: 'Middle School & Coordinate Geometry Syllabus | StudyTree',
    seoDescription:
      'Free Stage 3 Coordinate Geometry syllabus for ages 11 to 14: angle pairs, circles, 3D volume, slope and lines, transformations, and Pythagoras.',
    excerpt:
      'Middle school geometry unites spatial reasoning with algebra on the four-quadrant coordinate plane. This syllabus covers angle relationships, circles and 3D solids, slope and linear graphing, coordinate transformations for congruence and similarity, and visual proofs and uses of the Pythagorean theorem.',
    typicalAgeRange: '11-14',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Angle relationships and composite polygon area',
        description:
          'Solve algebraic angle equations using complementary, supplementary, vertical, and parallel-transversal angle pairs, apply triangle angle sums, and find areas of triangles, trapezoids, and composite polygons.',
      },
      {
        unitNumber: 2,
        title: 'Circles and 3D surface area and volume',
        description:
          'Connect circle circumference ($C = 2\\pi r = \\pi d$) and area ($A = \\pi r^2$) visually, and compute surface area and volume for right prisms, pyramids, cylinders, cones, and spheres.',
      },
      {
        unitNumber: 3,
        title: 'Four-quadrant plane, slope, and linear equations',
        description:
          'Graph across all four quadrants, compute slope as vertical change over horizontal change, write lines in $y = mx + b$ and $Ax + By = C$ forms, and verify two-line intersections.',
      },
      {
        unitNumber: 4,
        title: 'Coordinate transformations: congruence and similarity',
        description:
          'Apply translations, reflections, and rotations on the coordinate grid to verify congruence, and use centered dilations with scale factor $k$ to establish geometric similarity.',
      },
      {
        unitNumber: 5,
        title: 'Pythagorean theorem, distance formula, and midpoint',
        description:
          'Prove $a^2 + b^2 = c^2$ visually by area rearrangement, test right triangles with its converse, solve 2D and 3D diagonal problems, and derive coordinate distance and midpoint formulas.',
      },
    ],
    milestones: [
      'Sets up and solves equations for unknown angles across intersecting and parallel lines cut by a transversal.',
      'Calculates circle circumference and area along with surface area and volume of prisms, cylinders, cones, and spheres.',
      'Translates among tables, slope-intercept equations ($y = mx + b$), and four-quadrant graphs, including vertical and horizontal lines.',
      'Uses rigid motions and dilations to justify congruence or similarity, and applies the Pythagorean theorem to find coordinate distances.',
    ],
    misconceptions: [
      {
        title: 'Flipping slope to run over rise or confusing zero and undefined slope',
        explanation:
          'Students frequently divide horizontal change by vertical change or swap flat lines (slope 0) with vertical lines (undefined slope). Sketching a right slope triangle on the grid and checking division by zero separates both cases cleanly.',
      },
      {
        title: 'Plugging diameter into the circle area formula or mixing circumference and area',
        explanation:
          'Substituting diameter $d$ straight into $A = \\pi r^2$ makes the calculated area four times too large. Halving diameter to find the radius first and checking linear units (cm) against square units ($\\text{cm}^2$) prevents formula swaps.',
      },
      {
        title: 'Placing the hypotenuse into a or b inside a^2 + b^2 = c^2',
        explanation:
          'When solving for a missing leg of a right triangle, learners often add the hypotenuse squared to the known leg squared. Pointing an arrow straight across from the 90-degree corner always identifies $c$ as the longest side first.',
      },
      {
        title: 'Dropping negative signs in coordinate distance calculations',
        explanation:
          'Finding the horizontal gap between $-4$ and $3$ by computing $3 - 4 = -1$ ignores crossing zero. Plotting both points on the grid shows a span of 7 units because $3 - (-4) = 7$.',
      },
    ],
    faqs: [
      {
        question: 'What is the difference between a zero slope and an undefined slope on a graph?',
        answer:
          'A horizontal line has zero vertical rise across any run, giving 0 divided by a nonzero number, which equals 0. A vertical line has zero horizontal run, requiring division by 0, so its slope is undefined.',
      },
      {
        question:
          'Why does the Pythagorean theorem only work on right triangles, and how does its converse help?',
        answer:
          'The area proof of $a^2 + b^2 = c^2$ relies on a 90-degree corner between legs $a$ and $b$. Its converse lets you test any three side lengths: if the two shorter squares sum to the longest square, the triangle must contain a right angle.',
      },
      {
        question: 'How is the coordinate distance formula connected to the Pythagorean theorem?',
        answer:
          'The distance formula is simply the Pythagorean theorem applied on a coordinate grid. The horizontal difference $(x_2 - x_1)$ and vertical difference $(y_2 - y_1)$ form the two perpendicular legs of a right triangle whose hypotenuse is the distance between the points.',
      },
      {
        question:
          'What is the difference between rigid transformations and dilations in middle school geometry?',
        answer:
          'Translations, reflections, and rotations are rigid motions that keep side lengths and angle measures identical, producing congruent figures. Dilations preserve angles while scaling all side lengths by a factor $k$, producing similar figures.',
      },
    ],
  },
  'basic-probability-statistics': {
    courseSlug: 'basic-probability-statistics',
    updatedAt: '2026-12-21',
    seoTitle: 'Basic Probability & Statistics: Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 3 Probability and Statistics syllabus for ages 11 to 14: box plots, IQR and MAD, compound probability, sampling bias, and scatter plots.',
    excerpt:
      'Middle school statistics and probability move from describing a single chart to quantifying spread, testing chance with models, and evaluating whether a sample represents a larger population. This syllabus covers box plots, IQR and MAD, compound events, sampling bias, scatter plots, and two-way tables.',
    typicalAgeRange: '11-14',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Center and spread: mean, median, IQR, and MAD',
        description:
          'Compare distributions using mean, median, and mode alongside spread measures including range, Interquartile Range (IQR), and Mean Absolute Deviation (MAD).',
      },
      {
        unitNumber: 2,
        title: 'Five-number summaries, box plots, and histograms',
        description:
          'Construct and read box plots from the five-number summary (minimum, $Q_1$, median, $Q_3$, maximum) and compare binned histograms and frequency tables to spot skew and clusters.',
      },
      {
        unitNumber: 3,
        title: 'Sample spaces, theoretical probability, and simulations',
        description:
          'Compute simple and complementary event probabilities $P(E) = \\frac{n(E)}{n(S)}$, run repeated trials to connect experimental outcomes with theoretical models, and interpret likelihood from 0 to 1.',
      },
      {
        unitNumber: 4,
        title: 'Compound events, tree diagrams, and counting principles',
        description:
          'Organize multi-stage outcomes with tree diagrams, grids, and the Fundamental Counting Principle, distinguishing with-replacement events from without-replacement draws.',
      },
      {
        unitNumber: 5,
        title: 'Random sampling, bias, and comparing two populations',
        description:
          'Tell representative random samples apart from biased convenience samples, estimate population traits from sample proportions, and compare two groups by center difference relative to spread.',
      },
      {
        unitNumber: 6,
        title: 'Scatter plots, informal lines of best fit, and two-way tables',
        description:
          'Describe clusters, outliers, and linear or nonlinear associations on scatter plots, interpret the slope and intercept of an informal fit line $y = mx + b$, and compute conditional relative frequencies in two-way tables.',
      },
    ],
    milestones: [
      'Chooses median with IQR for skewed data or mean with MAD for symmetric data when comparing two distributions.',
      'Builds and interprets box plots and histograms accurately, explaining what each quartile section represents.',
      'Computes compound probabilities with tree diagrams and updates denominators accurately for without-replacement draws.',
      'Evaluates sampling bias, fits and interprets an informal scatter-plot trend line, and computes row or column percentages in two-way tables.',
    ],
    misconceptions: [
      {
        title: 'Expecting a fair coin to be "due" for tails after a streak of heads',
        explanation:
          'Students often believe four heads in a row makes tails more likely on flip five. Running repeated coin simulations shows that independent trials have no memory, so each flip stays at 50%.',
      },
      {
        title: 'Using the mean to summarize heavily skewed data with extreme outliers',
        explanation:
          'One extreme value pulls the arithmetic mean sharply upward while barely moving the median. Comparing neighborhood incomes with and without one outlier demonstrates why median and IQR describe skewed data more honestly.',
      },
      {
        title: 'Keeping the same denominator on draws without replacement',
        explanation:
          'When finding the chance of drawing two aces in a row without putting the first card back, learners often multiply $\\frac{4}{52}$ by $\\frac{3}{52}$ instead of $\\frac{3}{51}$. Removing the first card visually leaves 51 cards in the deck for the second draw.',
      },
      {
        title:
          'Dividing by the grand total on conditional two-way table questions or confusing correlation with causation',
        explanation:
          'Questions like "Among students who play sports, what percent prefer morning practice?" condition on the sports row total, not everyone surveyed. Likewise, ice cream sales and sunburns rise together because of hot weather, not because one causes the other.',
      },
    ],
    faqs: [
      {
        question:
          'When should middle schoolers describe a data set with median and IQR instead of mean and MAD?',
        answer:
          'Use mean and MAD when a distribution is roughly symmetric without extreme outliers. When the data is skewed or includes a few extreme values, median and IQR give a truer picture of typical values and middle spread.',
      },
      {
        question:
          'Does a longer section of a box plot mean that quartile contains more data points?',
        answer:
          'No. Each of the four sections of a box plot holds roughly 25% of the data values. A wider whisker or box half simply means those 25% of values are spread farther apart, while a short section means they are tightly clustered.',
      },
      {
        question:
          'Why does sampling method matter more than sample size alone when estimating a population?',
        answer:
          'Surveying 500 people outside a coffee shop still produces a biased estimate of an entire town because non-coffee drinkers were excluded. A smaller random sample gives every member of the population a fair chance of being included.',
      },
      {
        question:
          'How do you pick the right denominator for a conditional relative frequency in a two-way table?',
        answer:
          'Look for the restricting group in the question, such as "of the eighth graders" or "among students who ride the bus." Divide the matching cell count by that specific row or column total rather than the grand total in the bottom corner.',
      },
    ],
  },
};

export default STAGE_3_SYLLABI;
