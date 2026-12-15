/**
 * The writing direction of a locale, from its script. Internal to `time/` except for the public
 * name.
 */

/** The right-to-left scripts, by their ISO 15924 code. */
const RTL_SCRIPTS: ReadonlySet<string | undefined> = /* @__PURE__ */ new Set([
  'Arab',
  'Hebr',
  'Thaa',
  'Syrc',
  'Nkoo',
  'Adlm',
  'Rohg',
  'Mand',
  'Samr',
]);

/**
 * The writing direction of a locale: `'rtl'` for a language written in a right-to-left script
 * (Arabic, Hebrew, Persian, Urdu, Pashto, Dhivehi, …), `'ltr'` for the rest. The script is the
 * tag's own, or the likely one of its language (`'ar'` is Arabic script, `'ku'` Latin and
 * `'ku-Arab'` Arabic). The chart's `direction: 'auto'` is this function applied to `locale`.
 *
 * It asks `Intl.Locale` and nothing else, so a server and a browser agree.
 *
 * @param locale - BCP 47 language tag, e.g. `'en'`, `'ar'` or `'ur-PK'`.
 * @returns `'rtl'` or `'ltr'`.
 * @throws RangeError for a tag that is not well formed (from `Intl`).
 *
 * @example
 * ```ts
 * getLocaleDirection('he-IL'); // 'rtl'
 * getLocaleDirection('uk');    // 'ltr'
 * ```
 */
export function getLocaleDirection(locale: string): 'ltr' | 'rtl' {
  return RTL_SCRIPTS.has(new Intl.Locale(locale).maximize().script) ? 'rtl' : 'ltr';
}
