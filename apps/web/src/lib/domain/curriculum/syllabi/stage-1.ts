/**
 * Authored Open Syllabus entries for planned Stage 1 (Early Childhood) Mathematics courses.
 */

import type { MathCourseSyllabus } from '#lib/domain/curriculum/syllabi/types.ts';

export const STAGE_1_SYLLABI: Readonly<Record<string, MathCourseSyllabus>> = {
  'counting-cardinality': {
    courseSlug: 'counting-cardinality',
    updatedAt: '2026-12-20',
    seoTitle: 'Counting & Cardinality (Ages 3-6): Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 1 Counting and Cardinality syllabus for ages 3 to 6: one-to-one counting, numerals 0 to 20, comparing sets, and teen number bonds.',
    excerpt:
      'Children often recite number names long before they pair each spoken word with one object or realize the last number tells the total. This syllabus builds steady counting to 20, numeral reading and writing, quantity comparisons, and part-whole number bonds for 5, 10, and teen numbers.',
    typicalAgeRange: '3-6',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Stable number sequence (1 to 20)',
        description:
          'Practice saying number names in consistent order up to 20, counting forward from any starting number, and counting backward from small totals.',
      },
      {
        unitNumber: 2,
        title: 'One-to-one counting',
        description:
          'Match exactly one spoken count word to each physical object without skipping items or tagging the same object twice.',
      },
      {
        unitNumber: 3,
        title: 'Cardinality and order independence',
        description:
          'Recognize that the final count word names the total size of the whole set, and see that rearranging objects or counting from the other end keeps the same total.',
      },
      {
        unitNumber: 4,
        title: 'Counting out a requested group',
        description:
          'Keep a target number in mind while pulling a smaller subset, such as handing over 6 blocks from a larger pile and stopping right on time.',
      },
      {
        unitNumber: 5,
        title: 'Written numerals (0 to 20) and comparing sets',
        description:
          'Connect spoken counts and collections to written numerals from 0 to 20, treat zero as an empty group, and compare sets using more, fewer, and equal.',
      },
      {
        unitNumber: 6,
        title: 'Number bonds for 5, 10, and teen numbers',
        description:
          'Split 5 and 10 into partner pairs with number bonds and build teen numbers (11 to 19) as one full ten-frame plus leftover ones.',
      },
    ],
    milestones: [
      'Recites numbers in consistent order to 20, counts on from a number other than 1, and counts backward from 10.',
      'Counts up to 20 objects in rows or scattered clusters accurately and states the total right away without recounting.',
      'Reads and writes numerals from 0 to 20, uses 0 for an empty set, and compares groups using more, fewer, and equal.',
      'Breaks 5 and 10 into partner parts and describes teen numbers such as 14 as one group of 10 and 4 more ones.',
    ],
    misconceptions: [
      {
        title: 'Recounting the whole group when asked "How many?"',
        explanation:
          'Many preschoolers count "1, 2, 3, 4" cleanly, then immediately start over from 1 when asked how many items there are. Circling the whole group with your hand and saying "The last number we said was 4, so there are 4 blocks altogether" links the count to the total.',
      },
      {
        title: 'Saying number words faster than pointing',
        explanation:
          'Spoken counting often runs ahead of young fingers, so a child says "three, four" while tapping one item. Slowing down to slide each counted object into a separate pile keeps one spoken word paired with one physical move.',
      },
      {
        title: 'Judging spread-out rows as having more or ignoring zero',
        explanation:
          'A wide row of 5 counters can look bigger than a tight row of 6, and an empty bowl can feel like it has no number at all. Lining items up one-to-one across rows and labeling an empty bowl with 0 builds fair comparison habits.',
      },
      {
        title: 'Reversing or splitting teen numerals like 16',
        explanation:
          'Because English says the ones digit first in words like "sixteen," children sometimes write 61 or read 16 as "one and six." Showing 16 on a double ten-frame as one full ten plus 6 extra counters makes the 1 in the tens place visible.',
      },
    ],
    faqs: [
      {
        question: 'Why does my child recount from 1 every time I ask how many objects are there?',
        answer:
          'Recounting from 1 usually means the child has learned the counting sequence as a routine without yet linking the final word to the whole group. After a short count of 3 to 5 items, gesture around the full set and repeat the last number together so the total becomes the answer.',
      },
      {
        question: 'When and how should we introduce zero to a young child?',
        answer:
          'Zero makes sense as soon as children count small everyday collections of 1 to 5. Point to an empty plate or basket alongside plates holding 1, 2, or 3 snacks and name it 0 so zero feels like a normal count for an empty set.',
      },
      {
        question: 'Why do children confuse teen numbers like 16 and 61?',
        answer:
          'In English, teen words name the ones part first ("six-teen"), while written numerals put the ten first (16). Practicing teen numbers alongside a filled ten-frame and leftover ones helps children hear and see 16 as ten and six more.',
      },
      {
        question: 'Does it matter which end of a row a child starts counting from?',
        answer:
          'No. Counting left-to-right, right-to-left, or starting in the middle always gives the same total as long as every object is counted once. Checking the same row from both ends together is a simple way to prove that order does not change quantity.',
      },
    ],
  },
  'pattern-recognition': {
    courseSlug: 'pattern-recognition',
    updatedAt: '2026-12-20',
    seoTitle: 'Pattern Recognition (Ages 3-5): Early Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 1 Pattern Recognition syllabus for ages 3 to 5: AB and ABC repeating cores, +1 growing staircases, spotting pattern errors, and rhythm transfer.',
    excerpt:
      'Spotting the rule behind colors, shapes, or beats trains young learners to notice structure in mathematics rather than memorizing isolated facts. This syllabus moves from alternating patterns to isolating the repeating core, extending early +1 growing staircases, and translating rules across sights and sounds.',
    typicalAgeRange: '3-5',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Simple repeating patterns (AB, ABB, AAB, ABC)',
        description:
          'Copy and continue alternating sequences using colors, shapes, and everyday objects while naming the repeating rhythm out loud.',
      },
      {
        unitNumber: 2,
        title: 'Finding the pattern core',
        description:
          'Identify the smallest repeating unit inside a longer chain, such as seeing red-blue-green as the core of a three-part pattern.',
      },
      {
        unitNumber: 3,
        title: 'Extending sequences, fixing gaps, and +1 staircases',
        description:
          'Fill in hidden spots in a pattern, catch deliberate mistakes, and notice early growing patterns where each step adds one more block.',
      },
      {
        unitNumber: 4,
        title: 'Translating patterns across sights and sounds',
        description:
          'Rebuild the same underlying rule in a different medium, such as turning a circle-square-square bead row into a stomp-clap-clap beat.',
      },
    ],
    milestones: [
      'Builds and extends AB, ABB, AAB, and ABC repeating patterns accurately with everyday objects or drawings.',
      'Points out the smallest repeating core unit inside a sequence instead of copying an entire long chain.',
      'Finds missing elements, repairs a broken link in a repeating row, and predicts the next tower in a +1 growing staircase.',
      'Transfers a known pattern structure across different materials, such as matching colored blocks to hand claps and foot taps.',
    ],
    misconceptions: [
      {
        title: 'Matching only the item right before the blank',
        explanation:
          'In a pattern like red-blue-blue, a child may look only at the last blue bead and keep adding blue beads instead of checking the full cycle. Framing each repeating chunk with two fingers or small cups makes the three-item core easier to see.',
      },
      {
        title: 'Treating the same pattern in new materials as unrelated',
        explanation:
          'A child who builds red-yellow-red-yellow effortlessly may stall when asked to make the same pattern with spoons and forks. Stacking the two rows directly on top of each other shows how each position matches one-to-one.',
      },
      {
        title: 'Seeing +1 growing staircases as disconnected groups',
        explanation:
          'When block towers grow from 1 to 2 to 3 to 4, young learners often treat each tower as a random pile rather than a rule. Building each new tower by copying the previous one and placing one extra block on top makes the +1 rule clear.',
      },
    ],
    faqs: [
      {
        question: 'What is the difference between a repeating pattern and a growing pattern?',
        answer:
          'A repeating pattern cycles through the same fixed core over and over, such as red-blue-red-blue. A growing pattern changes systematically at each step, such as block towers of 1, 2, 3, and 4 where every step adds one more block.',
      },
      {
        question: 'Why do preschool repeating patterns matter for algebra later on?',
        answer:
          'Finding a pattern core asks children to spot a general rule and use it to predict unseen items. That same habit of generalizing relationships underpins skip-counting, multiplication tables, functions, and algebraic rules in later grades.',
      },
      {
        question: 'What is a pattern core, and why is finding it harder than copying a pattern?',
        answer:
          'The pattern core is the shortest chunk that repeats to create the whole sequence, like A-B-C. Copying item by item only requires matching colors in order, whereas naming the core requires grouping the sequence into complete cycles.',
      },
      {
        question: 'How can families practice pattern transfer without special manipulatives?',
        answer:
          'Build a short pattern with snacks or laundry, such as big-small-small socks, then ask your child to act out the exact same rule with movements like jump-clap-clap. Saying the rhythm aloud helps them hear the shared structure.',
      },
    ],
  },
  'spatial-sense': {
    courseSlug: 'spatial-sense',
    updatedAt: '2026-12-20',
    seoTitle: 'Spatial Sense (Ages 2-5): Early Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 1 Spatial Sense syllabus for ages 2 to 5: position words, block building, perspective-taking, simple paths, and early mental rotation.',
    excerpt:
      'Spatial sense helps young children picture where objects sit, how pieces fit together, and how a scene changes from another spot in the room. This syllabus strengthens everyday positional vocabulary, balanced block play, perspective-taking, and early mental rotation before formal geometry begins.',
    typicalAgeRange: '2-5',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Positional words and relative location',
        description:
          'Use clear position language including over, under, behind, in front of, between, inside, and next to while placing and finding objects.',
      },
      {
        unitNumber: 2,
        title: 'Block building, balance, and 3D structures',
        description:
          'Stack, bridge, and enclose space with blocks while testing how weight, flat bases, and alignment keep a structure standing.',
      },
      {
        unitNumber: 3,
        title: 'Seeing a scene from another point of view',
        description:
          'Explore how a small arrangement of toys looks from the front, back, side, or above so learners begin stepping outside a single viewpoint.',
      },
      {
        unitNumber: 4,
        title: 'Simple paths, mazes, and mental rotation',
        description:
          'Follow step-by-step route clues through simple mazes and turn puzzle shapes in mind or by hand to match an outline.',
      },
    ],
    milestones: [
      'Follows and gives clear location clues using words like between, behind, under, inside, and next to.',
      'Builds stable block towers, bridges, and enclosures by adjusting base alignment when pieces wobble.',
      'Predicts which object is in front or hidden when looking at a small toy scene from the opposite side of a table.',
      'Traces simple paths through mazes and turns puzzle pieces purposefully to fit target spaces.',
    ],
    misconceptions: [
      {
        title: 'Assuming everyone around a table sees the exact same view',
        explanation:
          'Young children naturally expect a partner across the table to see the same front-to-back arrangement they see. Walking around the table together to check a small two-toy scene from both sides makes viewpoint shifts concrete.',
      },
      {
        title: 'Thinking an object changes identity when rotated',
        explanation:
          'A puzzle piece or familiar cutout turned upside down can look like an unfamiliar object at first. Slowly turning the piece in full view while naming its matching edges shows that rotation moves an object without changing what it is.',
      },
      {
        title: 'Mixing up "inside" and "on top of" around curved boundaries',
        explanation:
          'With open trays, yarn loops, or irregular outlines, children sometimes place an item on the rim when asked to put it inside. Tracing the closed boundary line with a finger first clarifies the border between inside and outside.',
      },
    ],
    faqs: [
      {
        question:
          'Why do young children mix up left and right after mastering words like over and behind?',
        answer:
          'Words like over, under, and inside stay tied to gravity or clear physical boundaries, while left and right flip whenever a person turns around. Mastering stable relative words first gives children a solid foundation before left-right fluency settles around ages 5 to 7.',
      },
      {
        question: 'How does everyday spatial language support later math learning?',
        answer:
          'Hearing and using precise words like between, corner, tilted, and tall builds mental models of space and magnitude. Research in early childhood math links richer spatial talk during block play and puzzles to stronger number line and geometry skills later on.',
      },
      {
        question: 'What is mental rotation, and how can parents build it during play?',
        answer:
          'Mental rotation is the ability to picture how an object will look after turning it, without moving it first. Jigsaw puzzles, shape sorters, and copying simple three-block models invite children to predict turns before placing a piece.',
      },
      {
        question:
          "At what age do children start understanding another person's visual perspective?",
        answer:
          'Basic visual perspective-taking emerges gradually between ages 3 and 5. Starting with two distinct toys placed one behind the other lets children physically walk around the table and verify what a partner can and cannot see.',
      },
    ],
  },
  'shape-identification': {
    courseSlug: 'shape-identification',
    updatedAt: '2026-12-20',
    seoTitle: 'Shape Identification & Composition (Ages 3-6) | StudyTree',
    seoDescription:
      'Free Stage 1 Shape Identification syllabus for ages 3 to 6: 2D and 3D shapes, sides and corners, rotated shapes, tangram composition, and equal halves.',
    excerpt:
      'Young children first recognize shapes by familiar look, then learn to check defining features like straight sides, corners, and flat faces. This syllabus moves from everyday 2D and 3D shapes to tilted variants, combining pieces into new shapes, and partitioning wholes into equal halves and quarters.',
    typicalAgeRange: '3-6',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Familiar flat shapes',
        description:
          'Name and spot circles, squares, triangles, and rectangles in pictures and everyday surroundings.',
      },
      {
        unitNumber: 2,
        title: 'Tilted, stretched, and unusual shapes',
        description:
          'Recognize valid triangles, squares, and rectangles even when rotated, narrow, or scaled differently from textbook examples.',
      },
      {
        unitNumber: 3,
        title: 'Sides, corners, and curved edges',
        description:
          'Shift from guessing by overall look to checking defining properties: straight sides, closed boundaries, curved edges, and corner counts.',
      },
      {
        unitNumber: 4,
        title: 'Everyday 3D solids',
        description:
          'Explore spheres, cubes, cylinders, and cones by noticing flat faces, curved surfaces, and how each solid rolls, slides, or stacks.',
      },
      {
        unitNumber: 5,
        title: 'Combining shapes and splitting equal shares',
        description:
          'Put pattern blocks and tangram pieces together to build new shapes, and split circles and rectangles into two or four equal shares (halves and quarters).',
      },
    ],
    milestones: [
      'Identifies narrow, wide, and rotated triangles and squares accurately instead of relying on one upright picture.',
      'Justifies why a flat shape belongs in a group by counting its straight sides and corners or noting curved edges.',
      'Distinguishes flat 2D shapes from solid 3D shapes and describes spheres, cubes, cylinders, and cones by faces and surfaces.',
      'Composes target shapes from pattern blocks or tangrams and splits circles or rectangles into equal halves and quarters.',
    ],
    misconceptions: [
      {
        title: 'Calling a tilted square a "diamond" instead of a square',
        explanation:
          'When a square stands on one corner at a 45-degree tilt, many children insist it stopped being a square. Turning a paper square smoothly back and forth while checking its 4 equal sides and square corners shows that orientation never changes the shape.',
      },
      {
        title: 'Rejecting skinny or upside-down triangles',
        explanation:
          'Children who mostly see symmetrical, roof-shaped triangles often reject long, pointed, or flat-top triangles. Counting "1, 2, 3 straight sides and 1, 2, 3 corners" together gives them a reliable rule that works on every triangle.',
      },
      {
        title: 'Calling a wedge with a curved side a triangle',
        explanation:
          'A pizza-slice cutout has three corners, so young learners often group it with triangles even though the crust edge curves. Tracing every edge with a finger and checking whether it stays straight separates true polygons from curved figures.',
      },
      {
        title: 'Thinking any two cut pieces count as halves',
        explanation:
          'After slicing a paper rectangle into one big piece and one small piece, children often call both pieces halves simply because there are two. Folding or stacking the pieces on top of each other makes equal area easy to test directly.',
      },
    ],
    faqs: [
      {
        question: 'Why does my child call a tilted square a diamond instead of a square?',
        answer:
          'Early shape posters almost always show squares resting flat on a bottom edge, so children associate upright position with the shape name. Rotating a cardboard square slowly in their hands while counting 4 equal sides and 4 square corners helps them see it stays a square at any angle.',
      },
      {
        question: 'How do I help a child recognize narrow or upside-down triangles?',
        answer:
          'Show a mix of tall, wide, tilted, and flat-top triangles alongside non-examples like open lines or curved wedges. Ask your child to test the rule every time: is the shape closed, does it have 3 straight sides, and does it have 3 corners?',
      },
      {
        question: 'Why do pattern blocks and tangrams matter before elementary geometry?',
        answer:
          'Combining two right triangles into a rectangle or two trapezoids into a hexagon teaches that shapes can be built and taken apart like numbers. That composition skill directly prepares learners for area, perimeter, and fractions in elementary school.',
      },
      {
        question:
          'How can young children tell the difference between two uneven pieces and true halves?',
        answer:
          'Focus on fair sharing rather than just counting pieces. Cutting paper shapes or sandwiches and placing one piece directly over the other lets children see whether both halves match with nothing sticking out.',
      },
    ],
  },
  'comparative-measurement': {
    courseSlug: 'comparative-measurement',
    updatedAt: '2026-12-20',
    seoTitle: 'Comparative Measurement (Ages 3-5): Math Syllabus | StudyTree',
    seoDescription:
      'Free Stage 1 Comparative Measurement syllabus for ages 3 to 5: comparing length, weight, and liquid capacity directly, plus measuring with non-standard units.',
    excerpt:
      'Before children can make sense of inches, centimeters, or grams, they need direct experience comparing how long, heavy, or full everyday objects are. This syllabus builds fair side-by-side comparison for length, weight, and liquid capacity, then introduces measuring end-to-end with repeated everyday units.',
    typicalAgeRange: '3-5',
    ogImageKey: 'general',
    units: [
      {
        unitNumber: 1,
        title: 'Comparing length and height side by side',
        description:
          'Line objects up at a shared starting edge to compare longer, shorter, taller, and equal lengths, and order three items cleanly.',
      },
      {
        unitNumber: 2,
        title: 'Exploring weight with balance scales',
        description:
          'Compare heavier, lighter, and balanced objects by hand and on a two-pan scale, discovering that larger objects are not always heavier.',
      },
      {
        unitNumber: 3,
        title: 'Pouring and comparing liquid capacity',
        description:
          'Predict and test which cups, bowls, or bottles hold more, less, or the same amount by pouring water or dry scoops between containers.',
      },
      {
        unitNumber: 4,
        title: 'Measuring with everyday non-standard units',
        description:
          'Measure books, shoes, or tables by laying identical paperclips, blocks, or footprints end-to-end with no gaps and no overlaps.',
      },
    ],
    milestones: [
      'Aligns objects along a shared starting edge to compare and order three items from shortest to longest.',
      'Uses a balance scale to determine which object is heavier or lighter and notices when a small dense item outweighs a larger light one.',
      'Tests liquid capacity by pouring directly between containers of different shapes instead of judging by height alone.',
      'Measures length accurately with identical non-standard units placed end-to-end without leaving spaces or overlapping.',
    ],
    misconceptions: [
      {
        title: 'Comparing length without lining up the starting ends',
        explanation:
          'A child may call a shorter crayon "longer" if its tip sticks out further because the other end was shifted forward. Pushing both objects flat against a book spine or table edge makes the shared baseline unmistakable.',
      },
      {
        title: 'Assuming a tall, narrow glass always holds more water',
        explanation:
          'Water climbs much higher inside a skinny cup than in a wide bowl, so preschoolers naturally focus on liquid height alone. Pouring the exact same cup of water back and forth between tall and wide containers lets them watch the level change without adding water.',
      },
      {
        title: 'Leaving gaps or mixing unit sizes when measuring',
        explanation:
          'When measuring a book with blocks, children often leave spaces between pieces, overlap ends, or mix big and small blocks. Agreeing on one identical unit and checking that every piece touches nose-to-tail builds the logic behind rulers.',
      },
    ],
    faqs: [
      {
        question: 'Why should children measure with blocks or paperclips before using a ruler?',
        answer:
          'A ruler hides individual units behind tiny hash marks and numbers, which often causes children to count tick marks instead of spaces. Laying identical blocks end-to-end teaches the core rules of measurement first: equal units, no gaps, no overlaps, and starting right at the edge.',
      },
      {
        question: 'Why does a tall, skinny glass look like it holds more water to a preschooler?',
        answer:
          'Young children tend to judge quantity by one striking visual cue at a time, and height stands out more than width. Pouring water from a wide bowl into a tall cup during bath or kitchen play builds direct intuition for capacity.',
      },
      {
        question:
          'How can parents teach fair length comparison when kids ignore the starting line?',
        answer:
          'Give both objects a physical wall to press against, such as the edge of a book, a ruler laid sideways, or a piece of tape on the floor. Once both ends touch the wall, children can look cleanly at the far end to see which extends farther.',
      },
      {
        question: 'What is the difference between bigger and heavier for young learners?',
        answer:
          'Preschoolers often use "big" to mean tall, wide, and heavy all at once. Comparing a large empty cardboard box or sponge with a small rock or full canned food lets children feel directly that size and weight are separate attributes.',
      },
    ],
  },
};

export default STAGE_1_SYLLABI;
