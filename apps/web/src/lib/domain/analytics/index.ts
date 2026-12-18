export {
  CHILD_DIRECTED_ROUTE_PREFIXES,
  PLAUSIBLE_EVENT_ENDPOINT,
  PLAUSIBLE_SCRIPT_SRC,
  PRIVATE_ROUTE_PREFIXES,
  isAnalyticsAllowed,
  isAnalyticsAllowedByAccount,
  isAnalyticsAllowedForPath,
  isChildDirectedAnalyticsBlockedPath,
  sanitizePageviewUrl,
  type AnalyticsRouteContext,
} from './policy.ts';

export {
  PLAUSIBLE_GOAL_NAMES,
  isAnalyticsEventName,
  resolveSignupRoleGroup,
  validateAnalyticsEvent,
  type AnalyticsEventName,
  type AnalyticsEventProps,
  type AnalyticsEventPropsMap,
  type SignupRoleFlags,
  type SignupRoleGroup,
} from './events.ts';
