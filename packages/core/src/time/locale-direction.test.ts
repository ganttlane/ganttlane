import { describe, expect, it } from 'vitest';

import { getLocaleDirection } from './locale-direction';

describe('getLocaleDirection', () => {
  it.each([
    'ar',
    'ar-EG',
    'he',
    'he-IL',
    'fa',
    'fa-AF',
    'ur-PK',
    'ps',
    'dv',
    'yi',
    'ku-Arab',
    'ckb',
  ])('FR-I18N-3: %s is written right to left', (locale) => {
    expect(getLocaleDirection(locale)).toBe('rtl');
  });

  it.each(['en', 'en-US', 'uk', 'de', 'ja', 'zh-Hans', 'ku', 'ar-Latn', 'xx'])(
    'FR-I18N-3: %s is written left to right',
    (locale) => {
      expect(getLocaleDirection(locale)).toBe('ltr');
    },
  );

  it('FR-I18N-3: a tag that is not well formed throws, as Intl does', () => {
    expect(() => getLocaleDirection('not a tag')).toThrow(RangeError);
  });
});
