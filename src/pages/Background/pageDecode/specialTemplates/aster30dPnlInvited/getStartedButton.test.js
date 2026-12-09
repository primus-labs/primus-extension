import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  findGetStartedSubmitButton,
  labelIncludesGetStarted,
} from './getStartedButton.js';

describe('labelIncludesGetStarted', () => {
  it('matches common casing', () => {
    assert.equal(labelIncludesGetStarted('Get Started'), true);
    assert.equal(labelIncludesGetStarted('  get started  '), true);
    assert.equal(labelIncludesGetStarted('Start'), false);
  });
});

describe('findGetStartedSubmitButton', () => {
  it('finds submit button with inner Get Started span', () => {
    const getStarted = {
      type: 'submit',
      querySelectorAll(selector) {
        if (selector !== 'span') {
          return [];
        }
        return [{ textContent: 'Get Started' }];
      },
    };
    const cancel = {
      type: 'submit',
      querySelectorAll() {
        return [{ textContent: 'Cancel' }];
      },
    };
    const doc = {
      querySelectorAll(selector) {
        if (selector !== 'button[type="submit"]') {
          return [];
        }
        return [cancel, getStarted];
      },
    };
    assert.equal(findGetStartedSubmitButton(doc), getStarted);
  });

  it('ignores submit button whose Get Started text is not in a span', () => {
    const doc = {
      querySelectorAll(selector) {
        if (selector !== 'button[type="submit"]') {
          return [];
        }
        return [
          {
            textContent: 'Get Started',
            querySelectorAll() {
              return [];
            },
          },
        ];
      },
    };
    assert.equal(findGetStartedSubmitButton(doc), null);
  });

  it('returns null when missing', () => {
    const doc = {
      querySelectorAll() {
        return [
          {
            textContent: 'Continue',
            querySelectorAll() {
              return [{ textContent: 'Continue' }];
            },
          },
        ];
      },
    };
    assert.equal(findGetStartedSubmitButton(doc), null);
  });
});
