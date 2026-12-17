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

function buildUniqueNodeMap<T extends CurriculumDagNode>(
  nodes: readonly T[],
): { readonly nodeMap: Map<string, T>; readonly uniqueNodes: readonly T[] } {
  const nodeMap = new Map<string, T>();
  const uniqueNodes: T[] = [];
  for (const node of nodes) {
    if (!nodeMap.has(node.id)) {
      nodeMap.set(node.id, node);
      uniqueNodes.push(node);
    }
  }
  return { nodeMap, uniqueNodes };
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

  const queue: string[] = [];
  for (const node of uniqueNodes) {
    if ((inDegree.get(node.id) ?? 0) === 0) {
      queue.push(node.id);
    }
  }

  const topologicalOrder: string[] = [];
  const visited = new Set<string>();
  let head = 0;

  while (head < queue.length) {
    const currentId = queue[head];
    head += 1;
    topologicalOrder.push(currentId);
    visited.add(currentId);

    for (const dependentId of dependents.get(currentId) ?? []) {
      const nextDegree = (inDegree.get(dependentId) ?? 0) - 1;
      inDegree.set(dependentId, nextDegree);
      if (nextDegree === 0) {
        queue.push(dependentId);
      }
    }
  }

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
  const { nodeMap } = buildUniqueNodeMap(nodes);
  const target = nodeMap.get(unitId);
  if (!target) {
    return [];
  }

  const seen = new Set<string>();
  const result: T[] = [];
  for (const prereqId of target.prerequisiteIds) {
    if (prereqId === unitId || seen.has(prereqId)) {
      continue;
    }
    const prereqNode = nodeMap.get(prereqId);
    if (prereqNode) {
      seen.add(prereqId);
      result.push(prereqNode);
    }
  }
  return result;
}

/**
 * Returns the direct dependent nodes that list unitId as a prerequisite, in catalog order.
 */
export function getDirectDependents<T extends CurriculumDagNode>(
  nodes: readonly T[],
  unitId: string,
): readonly T[] {
  const { nodeMap, uniqueNodes } = buildUniqueNodeMap(nodes);
  if (!nodeMap.has(unitId)) {
    return [];
  }

  const result: T[] = [];
  for (const node of uniqueNodes) {
    if (node.id === unitId) {
      continue;
    }
    if (node.prerequisiteIds.includes(unitId)) {
      result.push(node);
    }
  }
  return result;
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
  const { nodeMap, uniqueNodes } = buildUniqueNodeMap(nodes);
  const startNode = nodeMap.get(unitId);
  if (!startNode) {
    return [];
  }

  const ancestors = new Set<string>();
  const stack: string[] = [];
  for (const prereqId of startNode.prerequisiteIds) {
    if (prereqId !== unitId && nodeMap.has(prereqId) && !ancestors.has(prereqId)) {
      ancestors.add(prereqId);
      stack.push(prereqId);
    }
  }

  while (stack.length > 0) {
    const currentId = stack.pop();
    if (currentId === undefined) {
      break;
    }
    const currentNode = nodeMap.get(currentId);
    if (!currentNode) {
      continue;
    }
    for (const prereqId of currentNode.prerequisiteIds) {
      if (prereqId !== unitId && nodeMap.has(prereqId) && !ancestors.has(prereqId)) {
        ancestors.add(prereqId);
        stack.push(prereqId);
      }
    }
  }

  if (ancestors.size === 0) {
    return [];
  }

  const ancestorNodes = uniqueNodes.filter((node) => ancestors.has(node.id));
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const node of ancestorNodes) {
    inDegree.set(node.id, 0);
    dependents.set(node.id, []);
  }

  for (const node of ancestorNodes) {
    const seenPrereqs = new Set<string>();
    for (const prereqId of node.prerequisiteIds) {
      if (prereqId === node.id || !ancestors.has(prereqId) || seenPrereqs.has(prereqId)) {
        continue;
      }
      seenPrereqs.add(prereqId);
      inDegree.set(node.id, (inDegree.get(node.id) ?? 0) + 1);
      dependents.get(prereqId)?.push(node.id);
    }
  }

  const queue: string[] = [];
  for (const node of ancestorNodes) {
    if ((inDegree.get(node.id) ?? 0) === 0) {
      queue.push(node.id);
    }
  }

  const ordered: T[] = [];
  const emitted = new Set<string>();
  let head = 0;

  while (head < queue.length) {
    const currentId = queue[head];
    head += 1;
    const currentNode = nodeMap.get(currentId);
    if (currentNode) {
      ordered.push(currentNode);
      emitted.add(currentId);
    }
    for (const dependentId of dependents.get(currentId) ?? []) {
      const nextDegree = (inDegree.get(dependentId) ?? 0) - 1;
      inDegree.set(dependentId, nextDegree);
      if (nextDegree === 0) {
        queue.push(dependentId);
      }
    }
  }

  // Fallback for cyclic ancestor subgraphs so every reachable ancestor is returned deterministically.
  if (ordered.length < ancestorNodes.length) {
    for (const node of ancestorNodes) {
      if (!emitted.has(node.id)) {
        ordered.push(node);
      }
    }
  }

  return ordered;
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
