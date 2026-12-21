/**
 * Authored Open Syllabus entries for planned Stage 2 (Elementary School) Mathematics courses.
 */

import type { MathCourseSyllabus } from '#lib/domain/curriculum/syllabi/types.ts';

export const STAGE_2_SYLLABI: Readonly<Record<string, MathCourseSyllabus>> = {
  'number-sense-place-value': {
    courseSlug: 'number-sense-place-value',
    updatedAt: '2026-12-21',
    seoTitle: 'Number Sense & Place Value (Ages 6-11) Syllabus | StudyTree',
    seoDescription:
      'Free Stage 2 Number Sense and Place Value syllabus for ages 6 to 11: base-10 bundling, expanded form, open number lines, rounding, and regrouping.',
    excerpt:
      'Multi-digit numbers make sense once learners see that each column to the left multiplies a digit by 10. This syllabus builds base-10 bundling through 1,000,000, expanded form, number line comparisons, rounding, and flexible regrouping before formal algorithms begin.',
    typicalAgeRange: '6-11',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Base-10 bundling: ones, tens, hundreds, and thousands',
        description:
          'Trade 10 ones for 1 ten, 10 tens for 1 hundred, and 10 hundreds for 1 thousand with base-10 blocks and place-value charts to see how positional columns work.',
      },
      {
        unitNumber: 2,
        title: 'Expanded form and place-value decomposition',
        description:
          'Write multi-digit numbers up to 1,000,000 in standard form, additive expanded form (452 = 400 + 50 + 2), unit form (4 hundreds, 5 tens, 2 ones), and multiplicative place-value form (4 x 100 + 5 x 10 + 2 x 1).',
      },
      {
        unitNumber: 3,
        title: 'Number line placement, comparing, and rounding',
        description:
          'Locate multi-digit numbers on scaled number lines, compare magnitudes using <, >, and =, and round by checking midpoint distances rather than reciting chants.',
      },
      {
        unitNumber: 4,
        title: 'Flexible regrouping across place values',
        description:
          'Rename the same quantity in multiple ways, such as recognizing that 3 hundreds and 14 tens equal 440, or that 520 can be read as 52 tens.',
      },
    ],
    milestones: [
      'Reads and writes multi-digit whole numbers up to 1,000,000 in standard, word, and expanded forms.',
      'Explains why a digit in one column represents ten times the value of the same digit one place to its right.',
      'Places multi-digit numbers accurately on open number lines and rounds to any place value using midpoint reasoning.',
      'Regroups quantities flexibly across columns, such as rewriting 4 hundreds and 2 tens as 3 hundreds and 12 tens.',
    ],
    misconceptions: [
      {
        title: 'Writing spoken numbers as glued-together chunks (30024 for 324)',
        explanation:
          'When learners hear "three hundred twenty-four," they sometimes write 300 followed by 24. Placing each digit into labeled Hundreds, Tens, and Ones columns shows that position already carries the zeroes.',
      },
      {
        title: 'Reversing two-digit teen numbers like 14 and 41',
        explanation:
          'English names the ones digit first in teen words ("four-teen"), which leads children to put the 4 in the tens column. Unpacking 14 into 1 ten-rod and 4 ones alongside 41 as 4 ten-rods and 1 one makes the magnitude gap clear.',
      },
      {
        title: 'Thinking every number has only one valid base-10 breakdown',
        explanation:
          'Students often insist 520 can only be 5 hundreds and 2 tens, which later stalls multi-digit subtraction. Trading one hundred-flat for 10 ten-rods shows that 52 tens or 4 hundreds and 12 tens name the exact same total.',
      },
      {
        title: 'Rounding by chopping off digits instead of checking the midpoint',
        explanation:
          'Some learners round 478 to the nearest hundred as 400 by dropping the last two digits. Plotting 478 between 400 and 500 with 450 marked in the middle lets them see directly that 478 sits closer to 500.',
      },
    ],
    faqs: [
      {
        question:
          'Why does place value matter before teaching multi-digit addition and subtraction?',
        answer:
          'Carrying and borrowing are really trades between ones, tens, and hundreds. When students already see 42 as 3 tens and 12 ones, column regrouping makes logical sense instead of feeling like memorized steps.',
      },
      {
        question: 'Why do children write 300204 when asked to write three hundred twenty-four?',
        answer:
          'They are transcribing each spoken chunk literally (300, then 20, then 4) instead of assigning digits to positional slots. Building numbers with layered place-value cards or labeled columns shows how 300 + 20 + 4 stacks cleanly into 324.',
      },
      {
        question: 'What is flexible regrouping in elementary place value, and how is it used?',
        answer:
          'Flexible regrouping means naming a number in non-standard base-10 combinations, such as viewing 310 as 31 tens or 2 hundreds and 11 tens. That habit directly supports mental math, subtraction across zeroes, and dividing multi-digit numbers.',
      },
      {
        question: 'How does an open number line help elementary students understand rounding?',
        answer:
          'An open number line turns rounding into a distance question. By marking the two benchmark neighbors (such as 600 and 700) and the halfway point (650), students see which benchmark a number sits closer to instead of relying on rhymes.',
      },
    ],
  },
  arithmetic: {
    courseSlug: 'arithmetic',
    updatedAt: '2026-12-21',
    seoTitle: 'Elementary Arithmetic (Ages 6-11): Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 2 Arithmetic syllabus for ages 6 to 11: four-operation strategies, area models, bar-model word problems, primes, GCF, and LCM.',
    excerpt:
      'Strong arithmetic grows out of visual models like ten-frames, rectangular arrays, area boxes, and bar diagrams before settling into compact column algorithms. This syllabus covers all four whole-number operations, algebraic properties, multi-step word problems, and multiplicative structure through primes, GCF, and LCM.',
    typicalAgeRange: '6-11',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Addition, subtraction, regrouping, and bar models',
        description:
          'Build fact fluency within 20 using making-ten and derived-fact strategies, advance to partial sums and standard multi-digit regrouping, and model multi-step word problems with bar diagrams.',
      },
      {
        unitNumber: 2,
        title: 'Multiplication models, arrays, and area boxes',
        description:
          'Connect equal groups, multiplicative comparisons, rectangular arrays, and partitioned area models (such as splitting 24 x 16 into 20 + 4 by 10 + 6) to multi-digit multiplication.',
      },
      {
        unitNumber: 3,
        title: 'Division as sharing and grouping, plus remainders',
        description:
          'Distinguish equal sharing from equal grouping, build partial-quotient and standard division fluency, and interpret remainders in context (rounding up, dropping, or sharing further).',
      },
      {
        unitNumber: 4,
        title: 'Commutative, associative, and distributive properties',
        description:
          'Use structural rules such as a(b + c) = ab + ac to break hard products into friendlier mental parts and check why arithmetic shortcuts work.',
      },
      {
        unitNumber: 5,
        title: 'Factors, multiples, primes, GCF, and LCM',
        description:
          'Explore divisibility patterns, prime and composite numbers, factor trees, Greatest Common Factor (GCF), and Least Common Multiple (LCM) to prepare for fractions and factoring.',
      },
    ],
    milestones: [
      'Recalls and derives addition and subtraction facts within 20 and executes multi-digit column algorithms with regrouping.',
      'Multiplies multi-digit whole numbers using area models, partial products, and the standard algorithm.',
      'Solves multi-step contextual word problems with bar diagrams and interprets division remainders appropriately.',
      'Builds prime factorizations with factor trees and computes the GCF and LCM of two whole numbers.',
    ],
    misconceptions: [
      {
        title: 'Subtracting the smaller digit from the larger digit in each column',
        explanation:
          'In 52 - 17, learners often compute 7 - 2 = 5 in the ones place and get 45. Modeling 52 with base-10 blocks shows you only have 2 ones and must unpack a ten-rod into 10 ones before taking 7 away.',
      },
      {
        title: 'Dropping the placeholder zero in multi-digit multiplication',
        explanation:
          'When multiplying 34 x 25, students sometimes multiply 34 by 2 instead of 20 and misalign the second partial product. Linking the column steps to a four-box area model keeps the tens value visible.',
      },
      {
        title: 'Treating a division remainder as a decimal or ignoring context',
        explanation:
          'A remainder of 3 does not mean .3, and real-world problems handle leftovers differently. Asking whether 3 extra students can be left behind without a bus helps learners decide when to round up, drop, or split a remainder.',
      },
      {
        title: 'Swapping factors with multiples, or calling 1 prime and 2 composite',
        explanation:
          'Factors divide cleanly into a number, while multiples grow upward by multiplying it. Testing rectangles with unit tiles shows that prime numbers have exactly two distinct factors (1 and themselves), which rules out 1 and confirms 2.',
      },
    ],
    faqs: [
      {
        question: 'Why teach area models for multiplication before the standard column algorithm?',
        answer:
          'An area model splits a product like 24 x 16 into four clear partial products (200, 120, 40, and 24) so students see why every digit multiplies every other digit. Once that place-value structure is clear, the compact standard algorithm is much easier to use without placeholder errors.',
      },
      {
        question: 'Why is 1 neither prime nor composite, while 2 is a prime number?',
        answer:
          'A prime number has exactly two distinct whole-number factors: 1 and itself. The number 2 has two factors (1 and 2), making it the only even prime, whereas 1 has only a single factor and does not fit either prime or composite definitions.',
      },
      {
        question: 'How do bar models help children solve multi-step arithmetic word problems?',
        answer:
          'Bar diagrams turn sentences into proportional lengths representing parts, totals, and comparisons. Sketching the relationships first prevents students from grabbing numbers and guessing an operation based on surface keywords.',
      },
      {
        question:
          'What is the easiest way to keep factors and multiples straight in elementary math?',
        answer:
          'Connect factors to fitting inside a number (the factors of 12 are 1, 2, 3, 4, 6, and 12) and multiples to skip-counting upward from it (12, 24, 36, 48). A number has finitely many factors but infinitely many multiples.',
      },
    ],
  },
  'fractions-decimals-percentages': {
    courseSlug: 'fractions-decimals-percentages',
    updatedAt: '2026-12-21',
    seoTitle: 'Fractions, Decimals & Percents: Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 2 Fractions, Decimals, and Percentages syllabus for ages 6 to 11: number lines, fraction operations, decimal arithmetic, and percents.',
    excerpt:
      'Fractions, decimals, and percentages are three ways to describe the same rational quantities on a number line. This syllabus builds meaning from unit fractions and visual fraction strips through fraction division, all four decimal operations, and everyday percent calculations.',
    typicalAgeRange: '6-11',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Unit fractions, equal partitioning, and number lines',
        description:
          'Partition wholes into equal parts, read m/n as m copies of the unit fraction 1/n, and locate fractions accurately as points on a number line.',
      },
      {
        unitNumber: 2,
        title: 'Equivalent fractions, comparing, and mixed numbers',
        description:
          'Generate and simplify equivalent fractions using GCF, compare and order fractions using benchmarks like 1/2 and 1, and convert between improper fractions and mixed numbers.',
      },
      {
        unitNumber: 3,
        title: 'Adding and subtracting fractions and mixed numbers',
        description:
          'Combine fractions with like denominators first, then use visual fraction strips and LCM to build common denominators for unlike fractions and mixed numbers.',
      },
      {
        unitNumber: 4,
        title: 'Multiplying and dividing fractions visually',
        description:
          'Model fraction multiplication through scaling and 2D area rectangles, divide whole numbers and unit fractions, and use grouping bars to explain why dividing by c/d matches multiplying by d/c.',
      },
      {
        unitNumber: 5,
        title: 'Decimal place value and four-operation decimal arithmetic',
        description:
          'Extend place value to tenths, hundredths, and thousandths, track powers-of-10 shifts, compare and round decimals, and perform addition, subtraction, multiplication, and division with estimation checks.',
      },
      {
        unitNumber: 6,
        title: 'Percentages and benchmark conversions',
        description:
          'Interpret percentages as parts per hundred (p% = p/100), move fluently among benchmark fractions, decimals, and percents, and find a percent of a quantity.',
      },
    ],
    milestones: [
      'Places fractions, mixed numbers, and decimals to thousandths accurately on a shared number line.',
      'Adds, subtracts, multiplies, and divides fractions while justifying each method with fraction bars or area models.',
      'Computes all four decimal operations accurately and uses estimation to verify decimal-point placement.',
      'Converts fluently among fractions, decimals, and percentages and finds percentages of everyday quantities.',
    ],
    misconceptions: [
      {
        title: 'Adding numerators and denominators straight across (1/3 + 2/5 = 3/8)',
        explanation:
          'Treating top and bottom numbers as separate whole numbers produces an answer smaller than one of the addends. Lining up fraction strips shows thirds and fifths have different piece sizes and must be cut into common fifteenths first.',
      },
      {
        title: 'Assuming a larger denominator always means a larger fraction',
        explanation:
          'Because 8 is greater than 4, children often claim 1/8 is bigger than 1/4. Sharing one bar equally among 8 people versus 4 people makes it clear that more cuts produce smaller pieces.',
      },
      {
        title: 'Comparing decimals by digit count (claiming 0.45 is greater than 0.7)',
        explanation:
          'Reading 0.45 as "point forty-five" makes it look larger than "point seven." Rewriting 0.7 as 0.70 and shading both on a 100-square grid shows that 70 hundredths exceeds 45 hundredths.',
      },
      {
        title: 'Believing multiplication always makes bigger and division always makes smaller',
        explanation:
          'Whole-number habits break when learners see 6 x 1/2 = 3 or 3 divided by 1/4 = 12. Asking "How many quarter-bars fit inside 3 whole bars?" grounds fraction division in real counting instead of blind rules.',
      },
    ],
    faqs: [
      {
        question: 'Why does dividing by a fraction like 1/4 make the answer larger?',
        answer:
          'Division asks how many groups of a given size fit inside the starting amount. Since four 1/4-sized pieces fit inside every 1 whole, 3 divided by 1/4 counts 12 quarter-sized pieces in total.',
      },
      {
        question: 'How can parents help a child stop adding fraction denominators together?',
        answer:
          'Think of the denominator as a unit label, just like apples or inches. Adding 1 third and 2 thirds gives 3 thirds (the unit name stays the same), while 1 third and 2 fifths need a shared unit name like fifteenths before you can add.',
      },
      {
        question: 'Why do students think 0.45 is bigger than 0.7, and how do you fix it?',
        answer:
          'Students often import whole-number comparison habits and compare 45 against 7. Lining up tenths and hundredths on a 100-grid or writing 0.70 beside 0.45 lets them compare equal-sized hundredths directly.',
      },
      {
        question: 'When should students learn the reciprocal rule for dividing fractions?',
        answer:
          'Introduce multiplying by the reciprocal only after students solve division problems with visual fraction bars and common denominators. Seeing several concrete examples where dividing by 2/3 equals multiplying by 3/2 prevents flipping the wrong fraction.',
      },
    ],
  },
  'order-of-operations': {
    courseSlug: 'order-of-operations',
    updatedAt: '2026-12-21',
    seoTitle: 'Order of Operations & Exponents: Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 2 Order of Operations syllabus for ages 6 to 11: nested parentheses, precedence tiers without PEMDAS traps, exponents, and patterns.',
    excerpt:
      'Order of operations is a shared grammar so any two readers evaluate the same numerical expression to the exact same value. This syllabus replaces rigid PEMDAS or BODMAS myths with clear precedence tiers, nested grouping symbols, whole-number exponents, powers of 10, and numerical pattern rules.',
    typicalAgeRange: '6-11',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Nested grouping with parentheses, brackets, and braces',
        description:
          'Read and evaluate nested expressions using ( ), [ ], and { } from the innermost group outward, and see how moving parentheses changes an expression value.',
      },
      {
        unitNumber: 2,
        title: 'Precedence tiers without PEMDAS or BODMAS traps',
        description:
          'Apply the four precedence tiers cleanly: grouping symbols, exponents, multiplication and division strictly left to right, then addition and subtraction strictly left to right.',
      },
      {
        unitNumber: 3,
        title: 'Whole-number exponents and powers of 10',
        description:
          'Interpret a^n as repeated multiplication of the base, evaluate whole-number powers, and link 10^n to place-value digit shifts in whole-number and decimal arithmetic.',
      },
      {
        unitNumber: 4,
        title: 'Writing numerical expressions and two-rule patterns',
        description:
          'Translate plain-English descriptions into structured numerical expressions without evaluating first, and generate paired input-output tables from two numerical rules.',
      },
    ],
    milestones: [
      'Evaluates nested expressions with grouping symbols and whole-number exponents such as 4 x [12 - (3 + 5) / 2] + 2^3.',
      'Explains why multiplication and division share one tier and evaluates expressions like 12 / 3 x 2 left to right as 8.',
      'Computes whole-number powers and uses powers of 10 to explain digit shifts when multiplying or dividing decimals.',
      'Translates verbal descriptions into numerical expressions and builds input-output tables comparing two number patterns.',
    ],
    misconceptions: [
      {
        title: 'Always multiplying before dividing because M precedes D in PEMDAS',
        explanation:
          'Students who memorize PEMDAS as a six-step list often evaluate 12 / 3 x 2 as 12 / 6 = 2. Grouping multiplication and division into a single left-to-right tier shows why 12 / 3 comes first, giving 4 x 2 = 8.',
      },
      {
        title: 'Multiplying the base by the exponent (3^4 = 12)',
        explanation:
          'Seeing 3^4, beginners frequently compute 3 x 4 instead of four factors of 3. Writing out 3 x 3 x 3 x 3 = 81 side by side with 3 x 4 = 12 separates repeated multiplication from repeated addition.',
      },
      {
        title: 'Evaluating every expression strictly from left to right',
        explanation:
          'In 5 + 2 x 3, reading straight across gives 7 x 3 = 21 instead of 5 + 6 = 11. Marking multiplication as a tighter bundle than addition reminds learners to compute 2 x 3 before adding 5.',
      },
      {
        title: 'Treating parentheses around a sum as plain multiplication before simplifying',
        explanation:
          'When facing 6(3 + 4), some learners try to multiply 6 by 3 and then add 4 to get 22. Evaluating the grouped sum 3 + 4 = 7 inside the parentheses first keeps the structure intact.',
      },
    ],
    faqs: [
      {
        question:
          'Why does PEMDAS or BODMAS cause mistakes on problems like 12 divided by 3 times 2?',
        answer:
          'Because M is written before D in PEMDAS (and D before M in BODMAS), students think one outranks the other. In mathematics, multiplication and division have equal priority and are always evaluated left to right, so 12 / 3 x 2 = 4 x 2 = 8.',
      },
      {
        question: 'How do you help a student stop confusing exponents like 3^4 with 3 x 4?',
        answer:
          'Ask the student to expand every exponent into factors before calculating for the first few weeks: 3^4 means 3 x 3 x 3 x 3, which is 81. Naming the base as "what repeats" and the exponent as "how many factors" breaks the habit quickly.',
      },
      {
        question: 'Why do students write numerical expressions from words without solving them?',
        answer:
          'Translating "double the sum of 7 and 5" into 2 x (7 + 5) focuses attention on mathematical structure and parentheses rather than rushing to an arithmetic answer. That skill transfers directly to writing algebraic formulas later.',
      },
      {
        question: 'How are powers of 10 connected to decimal place-value shifts?',
        answer:
          'Multiplying by 10^3 means multiplying by 1,000, which shifts every digit three columns to the left on a place-value chart. Explaining powers of 10 through digit shifts avoids the misleading habit of "just adding zeroes" when decimals are involved.',
      },
    ],
  },
  'elementary-measurement': {
    courseSlug: 'elementary-measurement',
    updatedAt: '2026-12-21',
    seoTitle: 'Elementary Measurement & Volume: Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 2 Elementary Measurement syllabus for ages 6 to 11: metric and customary rulers, mass, capacity, elapsed time, money, and 3D volume.',
    excerpt:
      'Standard measurement turns everyday comparisons of length, weight, liquid capacity, time, and 3D space into shared numbers everyone can reproduce. This syllabus covers fractional and metric rulers, multi-step unit conversions, analog clocks and elapsed time, money problems, and packing unit cubes for 3D volume.',
    typicalAgeRange: '6-11',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Metric and fractional customary ruler measurement',
        description:
          'Measure lengths accurately from the zero mark using millimeters, centimeters, meters, and kilometers, as well as inches subdivided into halves, quarters, and eighths.',
      },
      {
        unitNumber: 2,
        title: 'Mass, liquid capacity, and multi-step unit conversions',
        description:
          'Estimate and convert within metric units (g and kg, mL and L) and customary units (oz and lb, cups, pints, quarts, and gallons) using ratio reasoning and place-value scaling.',
      },
      {
        unitNumber: 3,
        title: 'Analog clocks, elapsed time, money, and temperature',
        description:
          'Read analog clocks to the minute, find elapsed time across hour boundaries on open timelines, solve multi-step coin and bill word problems, and read Celsius and Fahrenheit scales.',
      },
      {
        unitNumber: 4,
        title: '3D cubic volume of rectangular and composite prisms',
        description:
          'Pack unit cubes without gaps or overlaps, connect layer counting to V = l x w x h and V = B x h, and find the total volume of L-shaped composite rectangular prisms.',
      },
    ],
    milestones: [
      'Measures objects to the nearest millimeter or 1/8 inch starting cleanly at zero and labels units consistently.',
      'Converts fluently among metric and customary units of length, mass, and liquid capacity in multi-step problems.',
      'Calculates elapsed time across hour boundaries using timelines and solves practical money and temperature word problems.',
      'Computes the cubic volume of right rectangular prisms and composite 3D boxes by layering unit cubes.',
    ],
    misconceptions: [
      {
        title: 'Lining an object up at the 1 mark on a ruler instead of 0',
        explanation:
          'Because counting starts at 1, children often place the left edge of a pencil on the 1-inch tick and read a length that is 1 unit too long. Highlighting the spaces between ticks shows that measurement counts intervals traveled, not tick labels.',
      },
      {
        title: 'Subtracting clock times in base 10 instead of base 60',
        explanation:
          'To find the time from 2:45 to 4:15, students sometimes compute 4.15 - 2.45 = 1.70, treating an hour as 100 minutes. Jumping along a timeline to whole hours (+15 min to 3:00, +1 hr to 4:00, +15 min to 4:15) avoids base-10 slips.',
      },
      {
        title: 'Multiplying when converting from a smaller unit to a larger unit',
        explanation:
          'Learners sometimes write 300 cm = 30,000 m because they remember the factor 100 but pick the wrong direction. A quick sanity check helps: since a meter is much longer than a centimeter, fewer meters fit into the same distance.',
      },
      {
        title: 'Counting only outer visible squares or adding dimensions for 3D volume',
        explanation:
          'Looking at a drawing of a cube stack, students may count exterior faces or compute l + w + h instead of hidden interior cubes. Peeling off horizontal layers one slice at a time shows that each layer holds l x w cubes repeated h times.',
      },
    ],
    faqs: [
      {
        question: 'Why do elementary students struggle with elapsed time on analog clocks?',
        answer:
          'Time uses groups of 60 minutes and 12 hours instead of the base-10 groups used in ordinary arithmetic. Using an open timeline with clean jumps to the nearest hour lets students add minutes and hours without tripping over base-10 subtraction.',
      },
      {
        question: 'How can a child remember whether to multiply or divide during unit conversions?',
        answer:
          'Always compare the physical sizes of the two units before calculating. Changing from a larger unit to a smaller unit (meters to centimeters) requires more pieces, so you multiply; changing from smaller to larger requires fewer pieces, so you divide.',
      },
      {
        question: 'Why does the ruler alignment error happen so often in elementary grades?',
        answer:
          'Children spend years counting discrete objects starting at 1, so they naturally point to 1 as the starting spot on a ruler. Practicing with a "broken ruler" that starts at 3 and counting the unit spaces between ticks builds true interval thinking.',
      },
      {
        question:
          'How should students build intuition for 3D cubic volume before memorizing V = l x w x h?',
        answer:
          'Start by building one flat rectangular base layer with unit cubes (B = l x w) and stacking identical layers upward to height h. Once learners picture volume as layers of cubes, the formula V = l x w x h makes immediate physical sense.',
      },
    ],
  },
  'elementary-geometry': {
    courseSlug: 'elementary-geometry',
    updatedAt: '2026-12-21',
    seoTitle: 'Elementary Geometry (Ages 6-11): Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 2 Elementary Geometry syllabus for ages 6 to 11: angles and protractors, polygon hierarchies, perimeter, area, 3D nets, and Quadrant I.',
    excerpt:
      'Elementary geometry moves learners beyond spotting shapes by appearance into reasoning with angles, parallel sides, area tiling, and coordinates. This syllabus builds protractor fluency, triangle and quadrilateral hierarchies, perimeter versus area, symmetry, 3D folding nets, and first-quadrant graphing.',
    typicalAgeRange: '6-11',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Lines, rays, angles, and protractor measurement',
        description:
          'Identify points, segments, rays, parallel and perpendicular lines, classify acute, right, obtuse, and straight angles, measure degrees with a protractor, and add adjacent angle measures.',
      },
      {
        unitNumber: 2,
        title: 'Triangle types and quadrilateral hierarchies',
        description:
          'Classify triangles by sides and angles, and organize parallelograms, trapezoids, rhombi, rectangles, and squares by shared properties rather than isolated pictures.',
      },
      {
        unitNumber: 3,
        title: 'Perimeter, 2D area tiling, and composite shapes',
        description:
          'Separate linear boundary length (perimeter) from square-unit interior coverage (area), compute composite rectilinear areas, and split rectangles into triangles.',
      },
      {
        unitNumber: 4,
        title: 'Line symmetry, rotational symmetry, and 3D nets',
        description:
          'Find lines of mirror symmetry, spot rotational symmetry in polygons, and match flat 2D nets to the 3D prisms and pyramids they fold into.',
      },
      {
        unitNumber: 5,
        title: 'First-quadrant coordinate plane (Quadrant I)',
        description:
          'Navigate the x-axis, y-axis, and origin (0, 0), plot and read ordered pairs (x, y), and graph real-world contexts and numerical patterns on a grid.',
      },
    ],
    milestones: [
      'Measures angles accurately with a protractor and finds unknown angle parts using additive degree sums.',
      'Explains inclusive quadrilateral properties, including why every square qualifies as both a rectangle and a rhombus.',
      'Computes perimeter and area of rectangles and composite rectilinear figures without mixing linear and square units.',
      'Identifies valid 3D folding nets and plots or interprets ordered pairs (x, y) in the first quadrant.',
    ],
    misconceptions: [
      {
        title: 'Thinking an angle with longer rays has a larger degree measure',
        explanation:
          'Learners often judge angle size by how long the drawn arms look instead of how wide the opening turns. Extending the rays while keeping the corner arc fixed shows that degree measure depends only on rotation.',
      },
      {
        title: 'Insisting that a square cannot also be a rectangle',
        explanation:
          'Because everyday speech contrasts squares with stretched rectangles, students resist overlapping categories. Checking the exact definition (four right angles) confirms that every square satisfies the rectangle rule.',
      },
      {
        title: 'Confusing perimeter and area or assuming equal perimeter means equal area',
        explanation:
          'Students frequently multiply length by width when asked for fencing around a yard. Pairing a string stretched around the border (linear units) with tiles covering the floor (square units) keeps both measures distinct.',
      },
      {
        title: 'Reading the wrong protractor scale or swapping (x, y) coordinates',
        explanation:
          'Beginners often read an acute 50-degree angle as 130 degrees on a dual-scale protractor, or plot (3, 5) by moving up 3 and right 5. Checking acute-versus-obtuse first and walking across x before climbing y prevents both slips.',
      },
    ],
    faqs: [
      {
        question: 'Why is every square considered a rectangle in elementary geometry?',
        answer:
          'A rectangle is defined as a quadrilateral with four right angles, and opposite sides equal follows automatically. Because a square has four right angles plus four equal sides, it meets every requirement of a rectangle as a special case.',
      },
      {
        question: 'How can children avoid reading the wrong scale on a protractor?',
        answer:
          'Before reading any numbers, have the student decide whether the angle is sharper than a square corner (acute, under 90 degrees) or wider (obtuse, over 90 degrees). That quick visual estimate immediately rules out the wrong row of numbers.',
      },
      {
        question: 'Why can two rectangles have the exact same perimeter but different areas?',
        answer:
          'A 1-by-5 rectangle and a 3-by-3 square both have a perimeter of 12 units, yet the thin rectangle holds 5 square units while the square holds 9. Testing different shapes made from the same loop of string makes the difference unmistakable.',
      },
      {
        question: 'How do students remember the order of coordinates in an ordered pair (x, y)?',
        answer:
          'Both alphabetical order (x comes before y) and a physical motion cue help: walk horizontally across the ground floor along the x-axis first, then ride the elevator straight up along the y-axis.',
      },
    ],
  },
  'elementary-data-graphing': {
    courseSlug: 'elementary-data-graphing',
    updatedAt: '2026-12-21',
    seoTitle: 'Elementary Data & Graphing: Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 2 Elementary Data and Graphing syllabus for ages 6 to 11: scaled bar graphs, pictographs, fractional line plots, fair-share mean, and bias.',
    excerpt:
      'Data analysis starts with asking a clear question, organizing observations into readable displays, and checking whether a chart tells the full story. This syllabus builds fluency with scaled pictographs, bar graphs, fractional line plots, early measures of center, and spotting misleading axes.',
    typicalAgeRange: '6-11',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Tally tables, scaled pictographs, and bar graphs',
        description:
          'Organize categorical observations into frequency tables, build pictographs with multi-unit keys, and construct bar graphs scaled by 1s, 2s, 5s, and 10s.',
      },
      {
        unitNumber: 2,
        title: 'Dot plots and line plots with fractional scales',
        description:
          'Plot repeated numerical measurements on dot plots and line plots marked in halves, quarters, and eighths, and answer total and difference questions from the plotted data.',
      },
      {
        unitNumber: 3,
        title: 'Mode, median, range, and fair-share mean',
        description:
          'Describe the typical value and spread of small data sets using mode, median, and range, and build intuition for the arithmetic mean by leveling stacks into equal fair shares.',
      },
      {
        unitNumber: 4,
        title: 'Spotting misleading scales and truncated baselines',
        description:
          'Inspect real-world charts critically to notice missing keys, uneven grid intervals, or vertical axes that do not start at zero and exaggerate small differences.',
      },
    ],
    milestones: [
      'Constructs and reads scaled bar graphs and pictographs accurately, including values falling halfway between labeled ticks.',
      'Builds line plots with fractional measurement scales (1/2, 1/4, 1/8) and solves sum and difference questions from the display.',
      'Finds mode, median, range, and arithmetic mean of small data sets and explains mean as an even redistribution.',
      'Identifies how a truncated vertical axis or missing pictograph key can distort visual comparisons.',
    ],
    misconceptions: [
      {
        title: 'Counting every pictograph icon as 1 while ignoring the key',
        explanation:
          'When a key states that one star represents 5 students, children often count 4 stars as 4 instead of 20. Checking the key first and unpacking each symbol into its group size keeps scaled counts accurate.',
      },
      {
        title: 'Connecting the tops of categorical bar graphs with a line',
        explanation:
          'Students sometimes draw lines linking separate categories like Apples, Bananas, and Oranges as though one fruit turned into the next over time. Separating ordered time axes from unordered category bins clarifies when line graphs make sense.',
      },
      {
        title: 'Confusing the arithmetic mean with the most common value (mode)',
        explanation:
          'Because "average" is used loosely in everyday speech, learners often pick the tallest stack as the mean. Moving blocks from taller stacks onto shorter ones until every column matches in height makes the fair-share mean concrete.',
      },
    ],
    faqs: [
      {
        question:
          'What does it mean to teach the arithmetic mean as a fair share in elementary school?',
        answer:
          'Instead of starting with the add-and-divide formula, students physically level unequal stacks of blocks or coins until every person has the exact same amount. That equalized height is the arithmetic mean, and it explains why the formula totals everything before splitting evenly.',
      },
      {
        question: 'Why do elementary line plots use fractions like 1/4 and 1/8 on the number line?',
        answer:
          'Fractional line plots connect measurement directly to data analysis. Measuring a set of pencils or leaves to the nearest quarter-inch and plotting each length lets students practice fraction addition and subtraction in a meaningful data context.',
      },
      {
        question: 'Why should students never connect bars on a categorical bar graph with a line?',
        answer:
          'A line implies continuous change or intermediate values between points, which makes sense for temperature over time but not between separate categories like pets or favorite colors. Leaving space between bars signals that each category stands on its own.',
      },
      {
        question:
          'How can a bar graph look misleading even when all the numbers are technically true?',
        answer:
          'If a vertical axis starts at 90 instead of 0, a bar at 95 looks five times taller than a bar at 91 even though the real difference is small. Checking the baseline and grid spacing before reacting to bar heights builds early data literacy.',
      },
    ],
  },
};

export default STAGE_2_SYLLABI;
