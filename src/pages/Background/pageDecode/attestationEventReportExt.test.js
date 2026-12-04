import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  resetPageDecodeSlotAttempts,
  recordSlotAttempt,
  buildStepProgress,
  sanitizeUrlForTelemetry,
  resolveCaptureSlotIndex,
} from './attestationEventReportExtSlots.js';

describe('attestationEventReportExt', () => {
  beforeEach(() => {
    resetPageDecodeSlotAttempts();
  });

  it('sanitizeUrlForTelemetry strips query and truncates', () => {
    const longPath = '/p/' + 'a'.repeat(600);
    const url = `https://example.com${longPath}?foo=bar`;
    const sanitized = sanitizeUrlForTelemetry(url);
    assert.ok(!sanitized.includes('?'));
    assert.ok(sanitized.length <= 512);
  });

  it('resolveCaptureSlotIndex skips needCapture false rows', () => {
    const requests = [
      { url: 'https://a', needCapture: false },
      { url: 'https://b' },
      { url: 'https://c' },
    ];
    assert.equal(resolveCaptureSlotIndex(requests, 1), 0);
    assert.equal(resolveCaptureSlotIndex(requests, 2), 1);
  });

  it('buildStepProgress reports ready, validate_failed, and not_captured', () => {
    recordSlotAttempt({
      slotIndex: 1,
      templateRequestUrl: 'https://api.example/b',
      outcome: 'validate_failed',
      failedJsonPath: '$.x',
    });
    const state = {
      activeTemplate: {
        datasourceTemplate: {
          requests: [
            { url: 'https://api.example/a' },
            { url: 'https://api.example/b' },
            { url: 'https://api.example/c', needCapture: false },
            { url: 'https://api.example/d' },
          ],
        },
      },
      requestsMap: {
        req1: {
          templateRequestUrl: 'https://api.example/a',
          isTarget: 1,
          url: 'https://api.example/a/path?x=1',
        },
      },
    };
    const progress = buildStepProgress(state);
    assert.equal(progress.reason, 'interception_timeout');
    assert.equal(progress.slots.length, 3);
    assert.equal(progress.slots[0].outcome, 'ready');
    assert.equal(progress.slots[1].outcome, 'validate_failed');
    assert.equal(progress.slots[2].outcome, 'not_captured');
  });

  it('buildStepProgress omits stepProgress consumers when code is not 00013 (unit: buildStepProgress only)', () => {
    const progress = buildStepProgress({
      activeTemplate: { datasourceTemplate: { requests: [{ url: 'https://x' }] } },
      requestsMap: {},
    });
    assert.equal(progress.slots[0].outcome, 'not_captured');
  });
});