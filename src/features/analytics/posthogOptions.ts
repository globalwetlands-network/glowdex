import type { BeforeSendFn, PostHogConfig } from 'posthog-js';

/** Build-time value of VITE_PUBLIC_ENVIRONMENT that marks a test build (GLO-243). */
export const TEST_ENVIRONMENT = 'test';

const tagTestEnvironment: BeforeSendFn = (event) =>
  event && {
    ...event,
    properties: { ...event.properties, environment: TEST_ENVIRONMENT },
  };

/**
 * PostHog init options. On a test build every captured event (pageviews,
 * autocapture, custom events) carries `environment: test`; otherwise events
 * are left unchanged. The value is trimmed and case-insensitive, so a stray
 * space or capital in the repo Variable doesn't silently drop the label.
 */
export function posthogOptions(
  apiHost: string,
  environment: string | undefined,
): Partial<PostHogConfig> {
  return {
    api_host: apiHost,
    // Client-side routing (/ → /map) needs history-based pageview capture.
    capture_pageview: 'history_change',
    autocapture: true,
    session_recording: {
      maskAllInputs: true,
    },
    ...(environment?.trim().toLowerCase() === TEST_ENVIRONMENT && {
      before_send: tagTestEnvironment,
    }),
  };
}
