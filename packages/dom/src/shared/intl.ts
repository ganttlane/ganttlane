/**
 * Dates and numbers in a locale, with English where the runtime does not have it (`Intl` would use
 * its own locale for a tag it does not know, such as `'xx'`). The same text as
 * `value.toLocaleString([locale, 'en'], options)`, but the formatters are kept: making one costs
 * about as much as seventy uses of it, and a chart formats the dates and numbers of every bar it
 * draws, which with `keyboard.barFocus` name each bar.
 *
 * The formatters are kept per `Intl` constructor, so a test that stands in for the runtime's
 * `Intl` gets its own. They hold nothing of a chart: the same locale and options give the same text
 * in every chart. At most {@link LIMIT} of each kind are kept; past that the store is emptied.
 *
 * @module
 */

const LIMIT = 64;

type Store<F> = WeakMap<object, Map<string, F>>;

const dates: Store<Intl.DateTimeFormat> = new WeakMap();
const numbers: Store<Intl.NumberFormat> = new WeakMap();

function formatter<F>(
  store: Store<F>,
  kind: object,
  locale: string,
  options: object | undefined,
  make: () => F,
): F {
  let kept = store.get(kind);
  if (kept === undefined) {
    kept = new Map();
    store.set(kind, kept);
  }
  const key = `${locale}|${options === undefined ? '' : JSON.stringify(options)}`;
  let found = kept.get(key);
  if (found === undefined) {
    found = make();
    if (kept.size >= LIMIT) kept.clear();
    kept.set(key, found);
  }
  return found;
}

/**
 * A date in a locale: `date.toLocaleString([locale, 'en'], options)`.
 *
 * @param date - The date, in the runtime's time zone.
 * @param locale - The chart's locale.
 * @param options - `Intl.DateTimeFormat` options.
 * @returns The text.
 */
export function formatDateIn(
  date: Date,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  const Format = Intl.DateTimeFormat;
  return formatter(
    dates,
    Format,
    locale,
    options,
    () => new Format([locale, 'en'], options),
  ).format(date);
}

/**
 * A number in a locale: `value.toLocaleString([locale, 'en'], options)`.
 *
 * @param value - The number.
 * @param locale - The chart's locale.
 * @param options - `Intl.NumberFormat` options.
 * @returns The text.
 */
export function formatNumberIn(
  value: number,
  locale: string,
  options?: Intl.NumberFormatOptions,
): string {
  const Format = Intl.NumberFormat;
  return formatter(
    numbers,
    Format,
    locale,
    options,
    () => new Format([locale, 'en'], options),
  ).format(value);
}
