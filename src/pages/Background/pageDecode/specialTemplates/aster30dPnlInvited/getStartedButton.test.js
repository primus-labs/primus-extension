import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  findGetStartedSubmitButton,
  isAsterGetStartedWatchPage,
  labelIncludesGetStarted,
  shouldAutoClickGetStarted,
  toAsterWatchPageKey,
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

describe('shouldAutoClickGetStarted', () => {
  it('clicks first time on landing when button exists', () => {
    assert.equal(
      shouldAutoClickGetStarted({
        isFirstClick: true,
        stillOnLandingPage: true,
        hasClickableButton: true,
        hasVisibleHostDialog: false,
      }),
      true
    );
  });

  it('re-clicks after page update only when host dialog is absent', () => {
    assert.equal(
      shouldAutoClickGetStarted({
        isFirstClick: false,
        pageUpdatedSinceClick: true,
        stillOnLandingPage: true,
        hasClickableButton: true,
        hasVisibleHostDialog: false,
      }),
      true
    );
    assert.equal(
      shouldAutoClickGetStarted({
        isFirstClick: false,
        pageUpdatedSinceClick: true,
        stillOnLandingPage: true,
        hasClickableButton: true,
        hasVisibleHostDialog: true,
      }),
      false
    );
  });

  it('does not re-click without a page update or after leaving landing', () => {
    assert.equal(
      shouldAutoClickGetStarted({
        isFirstClick: false,
        pageUpdatedSinceClick: false,
        stillOnLandingPage: true,
        hasClickableButton: true,
        hasVisibleHostDialog: false,
      }),
      false
    );
    assert.equal(
      shouldAutoClickGetStarted({
        isFirstClick: false,
        pageUpdatedSinceClick: true,
        stillOnLandingPage: false,
        hasClickableButton: true,
        hasVisibleHostDialog: false,
      }),
      false
    );
  });

  it('clicks again on each later page update when dialog is absent', () => {
    const update = {
      isFirstClick: false,
      pageUpdatedSinceClick: true,
      stillOnLandingPage: true,
      hasClickableButton: true,
      hasVisibleHostDialog: false,
    };
    assert.equal(shouldAutoClickGetStarted(update), true);
    assert.equal(shouldAutoClickGetStarted(update), true);
  });

  it('clicks when referral correction returns to template baseUrl', () => {
    assert.equal(
      shouldAutoClickGetStarted({
        isFirstClick: false,
        pageUpdatedSinceClick: false,
        returnedToBaseUrl: true,
        stillOnLandingPage: true,
        hasClickableButton: true,
        hasVisibleHostDialog: false,
      }),
      true
    );
  });
});

describe('isAsterGetStartedWatchPage', () => {
  const template = {
    dataPageTemplate: {
      baseUrl: 'https://www.asterdex.com/en/trade/pro/futures/BTCUSDT?ref=ABC',
    },
  };

  it('treats landing and template baseUrl as watch pages', () => {
    const landing = toAsterWatchPageKey(
      'https://www.asterdex.com/en/referral/OTHER'
    );
    assert.equal(
      isAsterGetStartedWatchPage(
        'https://www.asterdex.com/en/referral/OTHER?x=1',
        template,
        landing
      ),
      true
    );
    assert.equal(
      isAsterGetStartedWatchPage(
        'https://www.asterdex.com/en/trade/pro/futures/BTCUSDT?ref=ABC',
        template,
        landing
      ),
      true
    );
    assert.equal(
      isAsterGetStartedWatchPage(
        'https://www.asterdex.com/en/portfolio/pro',
        template,
        landing
      ),
      false
    );
  });
});
