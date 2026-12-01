import { describe, expect, it } from 'vitest';
import type { BeforeSendFn, CaptureResult } from 'posthog-js';
import { posthogOptions } from './posthogOptions';

const HOST = 'https://us.i.posthog.com';

const event: CaptureResult = {
  uuid: 'abc',
  event: 'ai_insight_loaded',
  properties: { mode: 'local', cell_id: null },
};

describe('posthogOptions (GLO-243)', () => {
  it('test build: every event carries environment: test', () => {
    const beforeSend = posthogOptions(HOST, 'test').before_send as BeforeSendFn;

    expect(beforeSend(event)).toEqual({
      ...event,
      properties: { mode: 'local', cell_id: null, environment: 'test' },
    });
    expect(event.properties).not.toHaveProperty('environment');
    expect(beforeSend(null)).toBeNull();
  });

  it.each([undefined, '', 'live'])(
    'environment %j: no before_send, so events are unchanged',
    (environment) => {
      expect(posthogOptions(HOST, environment)).toEqual({
        api_host: HOST,
        capture_pageview: 'history_change',
        autocapture: true,
        session_recording: { maskAllInputs: true },
      });
    },
  );
});
