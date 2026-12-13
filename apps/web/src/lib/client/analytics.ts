import {
  isAnalyticsAllowed,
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

export interface PlausibleInitOptions {
  readonly autoCapturePageviews?: boolean;
}

export interface PlausibleFn {
  (event: string, options?: PlausibleOptions): void;
  q?: unknown[][];
  init?: (opts?: PlausibleInitOptions) => void;
  o?: Record<string, unknown>;
}

export type AnalyticsWindow = Window & { plausible?: PlausibleFn };

export type GetAnalyticsWindow = () => AnalyticsWindow | undefined;

function defaultGetWindow(): AnalyticsWindow | undefined {
  return typeof window === 'undefined' ? undefined : (window as AnalyticsWindow);
}

/**
 * Privacy-first Plausible client facade that enforces account and route
 * eligibility, manual query-free SPA pageviews, and strict event allowlisting.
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

  configure(context: AnalyticsRouteContext): void {
    this.accountAllowed = context.accountAllowed;
    this.pathname = context.pathname;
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
      if (typeof win.plausible === 'function' && win.plausible.o?.autoCapturePageviews === false) {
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

      win.plausible.init?.({ autoCapturePageviews: false });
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
