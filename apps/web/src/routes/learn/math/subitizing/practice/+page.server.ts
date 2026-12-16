import { SUBITIZING_DEFAULT_SPEC } from '#lib/domain/exercises/subitizing/lesson-spec.ts';
import type { PageServerLoad } from './$types';

export function _createSubitizingPracticeLoad() {
  return async () => ({
    lessonId: SUBITIZING_DEFAULT_SPEC.id,
  });
}

export const load: PageServerLoad = _createSubitizingPracticeLoad();
