/**
 * Pure headless curriculum prerequisite DAG validation, traversal, and stage grouping.
 * Uses Map and Set exclusively so untrusted or prototype-colliding keys stay safe.
 */

export interface CurriculumDagNode {
  readonly id: string;
  readonly prerequisiteIds: readonly string[];
}

export interface StageDefinition {
  readonly stageNumber: number;
  readonly title: string;
  readonly ageRange: string;
}

export type CurriculumDagErrorKind =
  'duplicate-id' | 'self-dependency' | 'unknown-prerequisite' | 'cycle';

export type CurriculumSlugValidationKind = 'course' | 'lesson';

export type CurriculumSlugErrorKind = 'invalid-slug' | 'reserved-slug' | 'duplicate-slug';

export const RESERVED_COURSE_SLUGS = ['placement', 'progress'] as const;
export const RESERVED_LESSON_SLUGS = ['practice'] as const;

const FORBIDDEN_CURRICULUM_SLUG_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const RESERVED_COURSE_SLUG_SET: ReadonlySet<string> = new Set(RESERVED_COURSE_SLUGS);
const RESERVED_LESSON_SLUG_SET: ReadonlySet<string> = new Set(RESERVED_LESSON_SLUGS);
const CURRICULUM_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_CURRICULUM_SLUG_LENGTH = 96;

export interface CurriculumSlugDagNode extends CurriculumDagNode {
  readonly slug: string;
}

export interface CurriculumCatalogValidationError {
  readonly kind: CurriculumDagErrorKind | CurriculumSlugErrorKind;
  readonly nodeId: string;
  readonly slug?: string;
  readonly prerequisiteId?: string;
  readonly message: string;
}

export interface CurriculumCatalogValidationResult {
  readonly valid: boolean;
  readonly errors: readonly CurriculumCatalogValidationError[];
  readonly topologicalOrder: readonly string[];
}

export interface CurriculumDagError {
  readonly kind: CurriculumDagErrorKind;
  readonly nodeId: string;
  readonly prerequisiteId?: string;
  readonly message: string;
}

export interface CurriculumDagValidationResult {
  readonly valid: boolean;
  readonly errors: readonly CurriculumDagError[];
  readonly topologicalOrder: readonly string[];
}

export interface CurriculumStageGroup<
  T extends { readonly stageNumber: number; readonly status: string },
> {
  readonly stageNumber: number;
  readonly title: string;
  readonly ageRange: string;
  readonly lessons: readonly T[];
  readonly readyCount: number;
  readonly plannedCount: number;
}

export interface CurriculumDagIndex<T extends CurriculumDagNode> {
  readonly uniqueNodes: readonly T[];
  readonly nodeById: ReadonlyMap<string, T>;
  readonly directPrerequisitesById: ReadonlyMap<string, readonly T[]>;
  readonly directDependentsById: ReadonlyMap<string, readonly T[]>;
  getDirectPrerequisites(unitId: string): readonly T[];
  getDirectDependents(unitId: string): readonly T[];
  getUpstreamFoundations(unitId: string): readonly T[];
}

interface KahnSortResult {
  readonly order: readonly string[];
  readonly visited: ReadonlySet<string>;
}

const EMPTY_DAG_NODES: readonly never[] = Object.freeze([]);

function runKahnTopologicalSort(
  nodeIds: readonly string[],
  inDegree: Map<string, number>,
  dependentsById: ReadonlyMap<string, readonly string[]>,
): KahnSortResult {
  const queue: string[] = [];
  for (const nodeId of nodeIds) {
    if ((inDegree.get(nodeId) ?? 0) === 0) {
      queue.push(nodeId);
    }
  }

  const order: string[] = [];
  const visited = new Set<string>();
  let head = 0;

  while (head < queue.length) {
    const currentId = queue[head];
    head += 1;
    order.push(currentId);
    visited.add(currentId);

    for (const dependentId of dependentsById.get(currentId) ?? []) {
      const nextDegree = (inDegree.get(dependentId) ?? 0) - 1;
      inDegree.set(dependentId, nextDegree);
      if (nextDegree === 0) {
        queue.push(dependentId);
      }
    }
  }

  return { order, visited };
}

/**
 * Pre-indexes a curriculum DAG into prototype-safe maps for O(1) direct prerequisite
 * and dependent lookups and fast cycle-safe upstream traversal.
 */
export function createCurriculumDagIndex<T extends CurriculumDagNode>(
  nodes: readonly T[],
): CurriculumDagIndex<T> {
  const nodeById = new Map<string, T>();
  const uniqueNodes: T[] = [];

  for (const node of nodes) {
    if (!nodeById.has(node.id)) {
      nodeById.set(node.id, node);
      uniqueNodes.push(node);
    }
  }

  const prereqBuckets = new Map<string, T[]>();
  const dependentBuckets = new Map<string, T[]>();

  for (const node of uniqueNodes) {
    prereqBuckets.set(node.id, []);
    dependentBuckets.set(node.id, []);
  }

  for (const node of uniqueNodes) {
    const seenPrereqs = new Set<string>();
    const nodePrereqs = prereqBuckets.get(node.id);
    for (const prereqId of node.prerequisiteIds) {
      if (prereqId === node.id || seenPrereqs.has(prereqId)) {
        continue;
      }
      const prereqNode = nodeById.get(prereqId);
      if (!prereqNode) {
        continue;
      }
      seenPrereqs.add(prereqId);
      nodePrereqs?.push(prereqNode);
      dependentBuckets.get(prereqId)?.push(node);
    }
  }

  const directPrerequisitesById: ReadonlyMap<string, readonly T[]> = new Map(
    Array.from(prereqBuckets.entries(), ([id, list]) => [id, Object.freeze(list)]),
  );
  const directDependentsById: ReadonlyMap<string, readonly T[]> = new Map(
    Array.from(dependentBuckets.entries(), ([id, list]) => [id, Object.freeze(list)]),
  );
  const frozenUniqueNodes = Object.freeze(uniqueNodes);

  function getDirectPrerequisitesForId(unitId: string): readonly T[] {
    return directPrerequisitesById.get(unitId) ?? EMPTY_DAG_NODES;
  }

  function getDirectDependentsForId(unitId: string): readonly T[] {
    return directDependentsById.get(unitId) ?? EMPTY_DAG_NODES;
  }

  function getUpstreamFoundationsForId(unitId: string): readonly T[] {
    if (!nodeById.has(unitId)) {
      return EMPTY_DAG_NODES;
    }

    const ancestors = new Set<string>();
    const stack: string[] = [];
    for (const prereq of getDirectPrerequisitesForId(unitId)) {
      if (prereq.id !== unitId && !ancestors.has(prereq.id)) {
        ancestors.add(prereq.id);
        stack.push(prereq.id);
      }
    }

    while (stack.length > 0) {
      const currentId = stack.pop();
      if (currentId === undefined) {
        break;
      }
      for (const prereq of getDirectPrerequisitesForId(currentId)) {
        if (prereq.id !== unitId && !ancestors.has(prereq.id)) {
          ancestors.add(prereq.id);
          stack.push(prereq.id);
        }
      }
    }

    if (ancestors.size === 0) {
      return EMPTY_DAG_NODES;
    }

    const ancestorNodes = frozenUniqueNodes.filter((node) => ancestors.has(node.id));
    const ancestorIds = ancestorNodes.map((node) => node.id);
    const inDegree = new Map<string, number>();
    const subgraphDependents = new Map<string, string[]>();

    for (const nodeId of ancestorIds) {
      inDegree.set(nodeId, 0);
      subgraphDependents.set(nodeId, []);
    }

    for (const node of ancestorNodes) {
      for (const prereq of getDirectPrerequisitesForId(node.id)) {
        if (!ancestors.has(prereq.id)) {
          continue;
        }
        inDegree.set(node.id, (inDegree.get(node.id) ?? 0) + 1);
        subgraphDependents.get(prereq.id)?.push(node.id);
      }
    }

    const { order, visited } = runKahnTopologicalSort(ancestorIds, inDegree, subgraphDependents);
    const ordered: T[] = [];
    for (const nodeId of order) {
      const node = nodeById.get(nodeId);
      if (node) {
        ordered.push(node);
      }
    }

    // Fallback for cyclic ancestor subgraphs so every reachable ancestor is returned deterministically.
    if (ordered.length < ancestorNodes.length) {
      for (const node of ancestorNodes) {
        if (!visited.has(node.id)) {
          ordered.push(node);
        }
      }
    }

    return ordered;
  }

  return {
    uniqueNodes: frozenUniqueNodes,
    nodeById,
    directPrerequisitesById,
    directDependentsById,
    getDirectPrerequisites: getDirectPrerequisitesForId,
    getDirectDependents: getDirectDependentsForId,
    getUpstreamFoundations: getUpstreamFoundationsForId,
  };
}

/**
 * Validates a curriculum DAG for duplicate IDs, self-dependencies, unknown prerequisites,
 * and cycles using Kahn's topological sort.
 */
export function validateCurriculumDag(
  nodes: readonly CurriculumDagNode[],
): CurriculumDagValidationResult {
  const errors: CurriculumDagError[] = [];
  const nodeMap = new Map<string, CurriculumDagNode>();
  const uniqueNodes: CurriculumDagNode[] = [];

  for (const node of nodes) {
    if (nodeMap.has(node.id)) {
      errors.push({
        kind: 'duplicate-id',
        nodeId: node.id,
        message: `Duplicate curriculum node id "${node.id}".`,
      });
      continue;
    }
    nodeMap.set(node.id, node);
    uniqueNodes.push(node);
  }

  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  const nonSelfPrereqs = new Map<string, Set<string>>();
  const nonSelfDependents = new Map<string, Set<string>>();

  for (const node of uniqueNodes) {
    inDegree.set(node.id, 0);
    dependents.set(node.id, []);
    nonSelfPrereqs.set(node.id, new Set<string>());
    nonSelfDependents.set(node.id, new Set<string>());
  }

  for (const node of uniqueNodes) {
    const seenPrereqs = new Set<string>();
    for (const prereqId of node.prerequisiteIds) {
      if (seenPrereqs.has(prereqId)) {
        continue;
      }
      seenPrereqs.add(prereqId);

      if (prereqId === node.id) {
        errors.push({
          kind: 'self-dependency',
          nodeId: node.id,
          prerequisiteId: prereqId,
          message: `Curriculum node "${node.id}" cannot depend on itself.`,
        });
        inDegree.set(node.id, (inDegree.get(node.id) ?? 0) + 1);
        continue;
      }

      if (!nodeMap.has(prereqId)) {
        errors.push({
          kind: 'unknown-prerequisite',
          nodeId: node.id,
          prerequisiteId: prereqId,
          message: `Curriculum node "${node.id}" references unknown prerequisite "${prereqId}".`,
        });
        continue;
      }

      inDegree.set(node.id, (inDegree.get(node.id) ?? 0) + 1);
      dependents.get(prereqId)?.push(node.id);
      nonSelfPrereqs.get(node.id)?.add(prereqId);
      nonSelfDependents.get(prereqId)?.add(node.id);
    }
  }

  const uniqueNodeIds = uniqueNodes.map((node) => node.id);
  const { order: topologicalOrder, visited } = runKahnTopologicalSort(
    uniqueNodeIds,
    inDegree,
    dependents,
  );

  if (topologicalOrder.length < uniqueNodes.length) {
    // Isolate multi-node cycle members by peeling sources and sinks on non-self edges.
    const remaining = new Set<string>();
    for (const node of uniqueNodes) {
      if (!visited.has(node.id)) {
        remaining.add(node.id);
      }
    }

    let changed = true;
    while (changed) {
      changed = false;
      for (const candidateId of [...remaining]) {
        let hasIncoming = false;
        for (const prereqId of nonSelfPrereqs.get(candidateId) ?? []) {
          if (remaining.has(prereqId)) {
            hasIncoming = true;
            break;
          }
        }
        let hasOutgoing = false;
        for (const depId of nonSelfDependents.get(candidateId) ?? []) {
          if (remaining.has(depId)) {
            hasOutgoing = true;
            break;
          }
        }
        if (!hasIncoming || !hasOutgoing) {
          remaining.delete(candidateId);
          changed = true;
        }
      }
    }

    for (const node of uniqueNodes) {
      if (remaining.has(node.id)) {
        errors.push({
          kind: 'cycle',
          nodeId: node.id,
          message: `Curriculum node "${node.id}" is part of a prerequisite cycle.`,
        });
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    topologicalOrder,
  };
}

/**
 * Returns true when a slug matches lowercase kebab-case routing rules, avoids
 * prototype-polluting keys and path traversal, and is not reserved for the target level.
 */
export function isValidCurriculumSlug(
  slug: unknown,
  kind: CurriculumSlugValidationKind,
): slug is string {
  if (typeof slug !== 'string') {
    return false;
  }
  if (slug.length === 0 || slug.length > MAX_CURRICULUM_SLUG_LENGTH) {
    return false;
  }
  if (!CURRICULUM_SLUG_PATTERN.test(slug)) {
    return false;
  }
  if (FORBIDDEN_CURRICULUM_SLUG_KEYS.has(slug)) {
    return false;
  }
  if (kind === 'course' && RESERVED_COURSE_SLUG_SET.has(slug)) {
    return false;
  }
  if (kind === 'lesson' && RESERVED_LESSON_SLUG_SET.has(slug)) {
    return false;
  }
  return true;
}

/**
 * Validates slug format, reserved-slug exclusions, slug uniqueness, ID uniqueness,
 * prerequisite integrity, and DAG acyclicity in one deterministic pass.
 */
export function validateCurriculumSlugDag(
  nodes: readonly CurriculumSlugDagNode[],
  kind: CurriculumSlugValidationKind = 'course',
): CurriculumCatalogValidationResult {
  const errors: CurriculumCatalogValidationError[] = [];
  const seenSlugs = new Set<string>();
  const reservedSet = kind === 'course' ? RESERVED_COURSE_SLUG_SET : RESERVED_LESSON_SLUG_SET;

  for (const node of nodes) {
    const slug = node.slug;
    if (
      typeof slug !== 'string' ||
      slug.length === 0 ||
      slug.length > MAX_CURRICULUM_SLUG_LENGTH ||
      !CURRICULUM_SLUG_PATTERN.test(slug) ||
      FORBIDDEN_CURRICULUM_SLUG_KEYS.has(slug)
    ) {
      errors.push({
        kind: 'invalid-slug',
        nodeId: node.id,
        slug: typeof slug === 'string' ? slug : undefined,
        message: `Curriculum ${kind} "${node.id}" has invalid slug "${String(slug)}".`,
      });
      continue;
    }

    if (reservedSet.has(slug)) {
      errors.push({
        kind: 'reserved-slug',
        nodeId: node.id,
        slug,
        message: `Curriculum ${kind} "${node.id}" cannot use reserved slug "${slug}".`,
      });
      continue;
    }

    if (seenSlugs.has(slug)) {
      errors.push({
        kind: 'duplicate-slug',
        nodeId: node.id,
        slug,
        message: `Duplicate curriculum ${kind} slug "${slug}".`,
      });
      continue;
    }

    seenSlugs.add(slug);
  }

  const dagResult = validateCurriculumDag(nodes);
  for (const dagError of dagResult.errors) {
    errors.push(dagError);
  }

  return {
    valid: errors.length === 0,
    errors,
    topologicalOrder: dagResult.topologicalOrder,
  };
}

/**
 * Returns the direct prerequisite nodes declared for a unit in declared order.
 */
export function getDirectPrerequisites<T extends CurriculumDagNode>(
  nodes: readonly T[],
  unitId: string,
): readonly T[] {
  return createCurriculumDagIndex(nodes).getDirectPrerequisites(unitId);
}

/**
 * Returns the direct dependent nodes that list unitId as a prerequisite, in catalog order.
 */
export function getDirectDependents<T extends CurriculumDagNode>(
  nodes: readonly T[],
  unitId: string,
): readonly T[] {
  return createCurriculumDagIndex(nodes).getDirectDependents(unitId);
}

/**
 * Traces all upstream foundational ancestors of unitId deterministically and safely
 * even if the graph contains cycles, ordered from earliest foundational units to
 * immediate prerequisites.
 */
export function getUpstreamFoundations<T extends CurriculumDagNode>(
  nodes: readonly T[],
  unitId: string,
): readonly T[] {
  return createCurriculumDagIndex(nodes).getUpstreamFoundations(unitId);
}

/**
 * Groups lessons into ordered stage buckets with ready and planned counts.
 */
export function groupLessonsByStage<
  T extends { readonly stageNumber: number; readonly status: string },
>(
  lessons: readonly T[],
  stageDefinitions: readonly StageDefinition[],
): readonly CurriculumStageGroup<T>[] {
  const lessonsByStage = new Map<number, T[]>();
  for (const lesson of lessons) {
    const bucket = lessonsByStage.get(lesson.stageNumber);
    if (bucket) {
      bucket.push(lesson);
    } else {
      lessonsByStage.set(lesson.stageNumber, [lesson]);
    }
  }

  const seenStages = new Set<number>();
  const groups: CurriculumStageGroup<T>[] = [];
  for (const stage of stageDefinitions) {
    if (seenStages.has(stage.stageNumber)) {
      continue;
    }
    seenStages.add(stage.stageNumber);

    const stageLessons = lessonsByStage.get(stage.stageNumber) ?? [];
    let readyCount = 0;
    for (const lesson of stageLessons) {
      if (lesson.status === 'ready') {
        readyCount += 1;
      }
    }

    groups.push({
      stageNumber: stage.stageNumber,
      title: stage.title,
      ageRange: stage.ageRange,
      lessons: stageLessons,
      readyCount,
      plannedCount: stageLessons.length - readyCount,
    });
  }

  return groups;
}
