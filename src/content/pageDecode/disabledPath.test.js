import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DISABLED_GITHUB_TWO_FACTOR_URL_REGEX,
  DISABLED_LINKEDIN_MFA_URL_REGEX,
  DISABLED_OPENAI_MFA_URL_REGEX,
  DISABLED_X_MFA_URL_REGEX,
  DISABLED_HYPERLIQUID_JOIN_URL_REGEX,
  DISABLED_FOMO_REFERRAL_URL_REGEX,
  DISABLED_ASTER_INVITED_TRADE_SETUP_URL_REGEX,
} from './disabledUrlRegex.js';

function isMfaDisabledHref(href) {
  const lower = href.toLowerCase();
  return (
    DISABLED_GITHUB_TWO_FACTOR_URL_REGEX.test(lower) ||
    DISABLED_LINKEDIN_MFA_URL_REGEX.test(lower) ||
    DISABLED_OPENAI_MFA_URL_REGEX.test(lower) ||
    DISABLED_X_MFA_URL_REGEX.test(lower)
  );
}

describe('disabledPath MFA URL regexes', () => {
  const shouldDisable = [
    'https://github.com/sessions',
    'https://github.com/sessions/',
    'https://github.com/sessions/two-factor/app',
    'https://github.com/sessions/trusted-device',
    'https://github.com/sessions/two-factor',
    'https://github.com/settings/two_factor_checkup',
    'https://github.com/settings/two_factor_checkup?',
    'https://www.linkedin.com/mypreferences/d/two-factor-authentication/enroll',
    'https://www.linkedin.com/checkpoint/challenge/AQHIraNkTHSa2QAAAaF79CqJPXeRULArtes5X7Vc-ZdcHtbwMNeirqoBaFBvkpEhMkpXlTgr3v7VKuLRV5YH9HNjnyk0kw/?ut=05SMi0okka0sw1',
    'https://auth.openai.com/mfa-challenge/6ae04591b61c8191a90418bae4762869',
    'https://x.com/i/flow/two-factor-auth-app-enrollment',
    'https://x.com/i/jf/onboarding/web#/s/two_factor_code/r-q2d1r9',
    'https://x.com/i/jf/onboarding/web?redirect_after_login=%2Fhome&mode=login',
    'https://x.com/i/jf/onboarding/web?redirect_after_login=%2Fhome&mode=login#/s/two_factor_code/r-mon4m',
  ];

  for (const url of shouldDisable) {
    it(`disables popup for ${url.slice(0, 60)}...`, () => {
      assert.equal(isMfaDisabledHref(url), true);
    });
  }

  const shouldAllow = [
    'https://x.com/home',
    'https://github.com/',
    'https://github.com/login',
    'https://www.linkedin.com/feed/',
    'https://auth.openai.com/log-in',
  ];

  for (const url of shouldAllow) {
    it(`allows popup for ${url}`, () => {
      assert.equal(isMfaDisabledHref(url), false);
    });
  }
});

describe('Hyperliquid join modal hidden URLs', () => {
  it('hides modal path for join with referral code', () => {
    assert.equal(
      DISABLED_HYPERLIQUID_JOIN_URL_REGEX.test(
        'https://app.hyperliquid.xyz/join/PRIMUSLABS'
      ),
      true
    );
  });

  it('hides modal path for join root', () => {
    assert.equal(
      DISABLED_HYPERLIQUID_JOIN_URL_REGEX.test(
        'https://app.hyperliquid.xyz/join/'
      ),
      true
    );
  });

  it('does not hide portfolio', () => {
    assert.equal(
      DISABLED_HYPERLIQUID_JOIN_URL_REGEX.test(
        'https://app.hyperliquid.xyz/portfolio'
      ),
      false
    );
  });
});

describe('Fomo referral modal hidden URLs', () => {
  it('hides modal for /r/{referral} path', () => {
    assert.equal(
      DISABLED_FOMO_REFERRAL_URL_REGEX.test(
        'https://fomo.family/r/KeenSillyWren'
      ),
      true
    );
    assert.equal(
      DISABLED_FOMO_REFERRAL_URL_REGEX.test(
        'https://www.fomo.family/r/KeenSillyWren'
      ),
      true
    );
  });

  it('hides modal for ?r={referral} query', () => {
    assert.equal(
      DISABLED_FOMO_REFERRAL_URL_REGEX.test(
        'https://fomo.family/?r=KeenSillyWren'
      ),
      true
    );
    assert.equal(
      DISABLED_FOMO_REFERRAL_URL_REGEX.test(
        'https://fomo.family?r=KeenSillyWren'
      ),
      true
    );
    assert.equal(
      DISABLED_FOMO_REFERRAL_URL_REGEX.test(
        'https://fomo.family/?utm=1&r=KeenSillyWren'
      ),
      true
    );
  });

  it('does not hide fomo profile or home without referral param', () => {
    assert.equal(
      DISABLED_FOMO_REFERRAL_URL_REGEX.test(
        'https://fomo.family/profile/ArmedUrbanMacaw'
      ),
      false
    );
    assert.equal(
      DISABLED_FOMO_REFERRAL_URL_REGEX.test('https://fomo.family/'),
      false
    );
  });
});

describe('Aster invited trade setup modal hidden URLs', () => {
  it('hides modal on trade/pro setup URL', () => {
    assert.equal(
      DISABLED_ASTER_INVITED_TRADE_SETUP_URL_REGEX.test(
        'https://www.asterdex.com/en/trade/pro/futures/BTCUSDT?ref=101ab1'
      ),
      true
    );
  });

  it('does not hide portfolio pro', () => {
    assert.equal(
      DISABLED_ASTER_INVITED_TRADE_SETUP_URL_REGEX.test(
        'https://www.asterdex.com/en/portfolio/pro'
      ),
      false
    );
  });
});
