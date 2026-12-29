import type { NavigatorLike } from './types';

interface BrowserIdentity {
  readonly name: string;
  readonly version: string;
}

const UNKNOWN = 'Unknown';

/** Chromium adds a made-up brand such as "Not/A)Brand" to stop sites relying on the list's shape. */
const isPlaceholderBrand = (brand: string) => /not.*brand/i.test(brand);

/** Order matters: Edge and Opera also claim to be Chrome, and Chrome also claims to be Safari. */
const browserPatterns: readonly (readonly [name: string, pattern: RegExp])[] = [
  ['Microsoft Edge', /Edg\/([\d.]+)/],
  ['Opera', /OPR\/([\d.]+)/],
  ['Firefox', /Firefox\/([\d.]+)/],
  ['Google Chrome', /Chrome\/([\d.]+)/],
  ['Safari', /Version\/([\d.]+).*Safari/],
];

/** Order matters: Android also claims to be Linux, and iPhones and iPads mention Mac OS X. */
const osPatterns: readonly (readonly [name: string, pattern: RegExp])[] = [
  ['Windows', /Windows/],
  ['Android', /Android/],
  ['iOS', /iPhone|iPad/],
  ['macOS', /Mac OS X/],
  ['ChromeOS', /CrOS/],
  ['Linux', /Linux/],
];

/** Names the browser, preferring `userAgentData` (which only gives the major version). */
export const identifyBrowser = ({ userAgent, userAgentData }: NavigatorLike): BrowserIdentity => {
  const brands = userAgentData?.brands.filter(({ brand }) => !isPlaceholderBrand(brand)) ?? [];
  // Every Chromium browser lists "Chromium" next to its own name, which is the more useful one.
  const brand = brands.find(({ brand }) => brand !== 'Chromium') ?? brands[0];
  if (brand) return { name: brand.brand, version: brand.version };

  for (const [name, pattern] of browserPatterns) {
    const version = pattern.exec(userAgent)?.[1];
    if (version !== undefined) return { name, version };
  }
  return { name: UNKNOWN, version: UNKNOWN };
};

/** Names the operating system, preferring `userAgentData`. */
export const identifyOs = ({ userAgent, userAgentData }: NavigatorLike): string =>
  userAgentData?.platform ||
  (osPatterns.find(([, pattern]) => pattern.test(userAgent))?.[0] ?? UNKNOWN);
