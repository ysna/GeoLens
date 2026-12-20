import { describe, expect, it } from '@jest/globals';
import { DEFAULT_SETTINGS, parseSettings } from '../src/lib/settings';

describe('AI consent setting', () => {
  it('defaults to not allowed', () => {
    expect(DEFAULT_SETTINGS.aiConsent).toBe(false);
    expect(parseSettings(null).aiConsent).toBe(false);
    expect(parseSettings('{"shareAccuracy":true}').aiConsent).toBe(false);
  });
  it('keeps an explicit yes only', () => {
    expect(parseSettings('{"aiConsent":true}').aiConsent).toBe(true);
    expect(parseSettings('{"aiConsent":"yes"}').aiConsent).toBe(false);
  });
});
