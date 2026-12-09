import { isLearnLayout, type LearnLayout } from '#lib/domain/auth/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, cookies }) => {
  const cookieLayout = cookies.get('st_learn_layout');
  const learnLayout: LearnLayout = isLearnLayout(cookieLayout) ? cookieLayout : 'default';

  return {
    user: locals.user
      ? {
          name: locals.user.name,
          email: locals.user.email,
        }
      : null,
    roles: locals.roles ?? [],
    learnLayout,
  };
};
