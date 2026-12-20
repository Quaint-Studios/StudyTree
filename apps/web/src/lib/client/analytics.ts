import {
  PLAUSIBLE_EVENT_ENDPOINT,
  isAnalyticsAllowed,
  isAnalyticsAllowedForPath,
  sanitizePageviewUrl,
  validateAnalyticsEvent,
  type AnalyticsEventName,
  type AnalyticsEventPropsMap,
  type AnalyticsRouteContext,
} from '#lib/domain/analytics/index.ts';

export interface PlausibleOptions {
  readonly props?: Record<string, string>;
  readonly url?: string;
}

export interface PlausibleRequestPayload {
  readonly u?: string;
  readonly r?: string | null;
  readonly [key: string]: unknown;
}

export type PlausibleTransformRequest = (
  payload: PlausibleRequestPayload,
) => PlausibleRequestPayload | null;

export interface PlausibleInitOptions {
  readonly endpoint?: string;
  readonly autoCapturePageviews?: boolean;
  readonly outboundLinks?: boolean;
  readonly fileDownloads?: boolean;
  readonly formSubmissions?: boolean;
  readonly transformRequest?: PlausibleTransformRequest;
}

export interface PlausibleFn {
  (event: string, options?: PlausibleOptions): void;
  q?: unknown[][];
  init?: (opts?: PlausibleInitOptions) => void;
  o?: Record<string, unknown>;
}

export type AnalyticsWindow = Window & {
  plausible?: PlausibleFn;
  __stPlausibleTransformRequest?: PlausibleTransformRequest;
};

export type GetAnalyticsWindow = () => AnalyticsWindow | undefined;

function defaultGetWindow(): AnalyticsWindow | undefined {
  return typeof window === 'undefined' ? undefined : (window as AnalyticsWindow);
}

function sanitizeReferrerUrl(rawReferrer: unknown, currentOrigin: string): string | null {
  if (typeof rawReferrer !== 'string') {
    return null;
  }

  const trimmed = rawReferrer.trim();
  if (trimmed.length === 0) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  if (parsed.username !== '' || parsed.password !== '') {
    return null;
  }

  let normalizedCurrentOrigin = '';
  if (currentOrigin.trim().length > 0) {
    try {
      normalizedCurrentOrigin = new URL(currentOrigin).origin.toLowerCase();
    } catch {
      normalizedCurrentOrigin = currentOrigin.trim().toLowerCase();
    }
  }

  if (
    normalizedCurrentOrigin.length > 0 &&
    parsed.origin.toLowerCase() === normalizedCurrentOrigin
  ) {
    return null;
  }

  if (!isAnalyticsAllowedForPath(parsed.pathname)) {
    return null;
  }

  return sanitizePageviewUrl(parsed.origin, parsed.pathname);
}

/**
 * Privacy-first Plausible client facade that enforces account and route
 * eligibility, explicit endpoint configuration, disabled auto-listeners,
 * fail-closed transformRequest gating, and strict event allowlisting.
 */
export class StudyTreeAnalytics {
  private readonly getWindow: GetAnalyticsWindow;
  private accountAllowed = false;
  private pathname = '';
  private readonly initializedWindows = new WeakSet<object>();

  constructor(getWindow: GetAnalyticsWindow = defaultGetWindow) {
    this.getWindow = getWindow;
  }

  private resolveWindow(): AnalyticsWindow | undefined {
    try {
      return this.getWindow();
    } catch {
      return undefined;
    }
  }

  private bindTransformGate(win: AnalyticsWindow): PlausibleTransformRequest {
    const gate: PlausibleTransformRequest = (payload) => this.transformRequest(payload);
    try {
      win.__stPlausibleTransformRequest = gate;
    } catch {
      // Ignore read-only window objects in restricted contexts.
    }
    return gate;
  }

  transformRequest(payload: PlausibleRequestPayload): PlausibleRequestPayload | null {
    if (!this.isAllowed()) {
      return null;
    }

    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
      return null;
    }

    const win = this.resolveWindow();
    if (!win) {
      return null;
    }

    try {
      const livePathname =
        typeof win.location?.pathname === 'string' && win.location.pathname.length > 0
          ? win.location.pathname
          : this.pathname;

      if (!isAnalyticsAllowedForPath(livePathname)) {
        return null;
      }

      const origin = typeof win.location?.origin === 'string' ? win.location.origin : '';
      const cleanUrl = sanitizePageviewUrl(origin, livePathname);
      const cleanReferrer = sanitizeReferrerUrl(payload.r, origin);
      return {
        ...payload,
        u: cleanUrl,
        r: cleanReferrer,
      };
    } catch {
      return null;
    }
  }

  configure(context: AnalyticsRouteContext): void {
    this.accountAllowed = context.accountAllowed;
    this.pathname = context.pathname;

    const win = this.resolveWindow();
    if (win) {
      this.bindTransformGate(win);
    }
  }

  isAllowed(pathname?: string): boolean {
    return isAnalyticsAllowed({
      pathname: pathname ?? this.pathname,
      accountAllowed: this.accountAllowed,
    });
  }

  initQueue(pathname?: string): void {
    if (!this.isAllowed(pathname)) {
      return;
    }

    const win = this.resolveWindow();
    if (!win || this.initializedWindows.has(win)) {
      return;
    }

    try {
      const gate = this.bindTransformGate(win);

      if (
        typeof win.plausible === 'function' &&
        win.plausible.o?.autoCapturePageviews === false &&
        win.plausible.o?.endpoint === PLAUSIBLE_EVENT_ENDPOINT
      ) {
        this.initializedWindows.add(win);
        return;
      }

      if (typeof win.plausible !== 'function') {
        const queueFn: PlausibleFn = (...args: unknown[]) => {
          (queueFn.q ??= []).push(args);
        };
        queueFn.init = (opts?: PlausibleInitOptions) => {
          queueFn.o = opts ? { ...opts } : {};
        };
        win.plausible = queueFn;
      } else if (typeof win.plausible.init !== 'function') {
        const existing = win.plausible;
        existing.init = (opts?: PlausibleInitOptions) => {
          existing.o = opts ? { ...opts } : {};
        };
      }

      win.plausible.init?.({
        endpoint: PLAUSIBLE_EVENT_ENDPOINT,
        autoCapturePageviews: false,
        outboundLinks: false,
        fileDownloads: false,
        formSubmissions: false,
        transformRequest: gate,
      });
      this.initializedWindows.add(win);
    } catch {
      // Ignore analytics initialization errors in restricted browser contexts.
    }
  }

  trackPageview(pathname?: string): boolean {
    const targetPath = pathname ?? this.pathname;
    if (!this.isAllowed(targetPath)) {
      return false;
    }

    const win = this.resolveWindow();
    if (!win) {
      return false;
    }

    try {
      this.initQueue(targetPath);
      if (typeof win.plausible !== 'function') {
        return false;
      }
      const url = sanitizePageviewUrl(win.location.origin, targetPath);
      win.plausible('pageview', { url });
      return true;
    } catch {
      return false;
    }
  }

  track<E extends AnalyticsEventName>(event: E, props: AnalyticsEventPropsMap[E]): boolean {
    if (!this.isAllowed()) {
      return false;
    }

    const safeProps = validateAnalyticsEvent(event, props);
    if (!safeProps) {
      return false;
    }

    const win = this.resolveWindow();
    if (!win) {
      return false;
    }

    try {
      this.initQueue();
      if (typeof win.plausible !== 'function') {
        return false;
      }
      win.plausible(event, { props: { ...safeProps } });
      return true;
    } catch {
      return false;
    }
  }
}

export const analytics = new StudyTreeAnalytics();
