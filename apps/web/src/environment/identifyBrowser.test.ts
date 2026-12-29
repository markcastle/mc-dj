import { describe, expect, it } from 'vitest';
import { identifyBrowser, identifyOs } from './identifyBrowser';

const CHROME_LIKE = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.1.2 Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';

const brands = (...names: string[]) => ({
  userAgent: '',
  userAgentData: { platform: 'Windows', brands: names.map((brand) => ({ brand, version: '150' })) },
});

describe('identifyBrowser', () => {
  it('picks the product name out of the brand list', () => {
    expect(identifyBrowser(brands('Not/A)Brand', 'Chromium', 'Google Chrome'))).toEqual({
      name: 'Google Chrome',
      version: '150',
    });
  });

  it('settles for Chromium when that is the only real brand', () => {
    expect(identifyBrowser(brands('Not;A=Brand', 'Chromium')).name).toBe('Chromium');
  });

  it('falls back to the user agent when the brand list is useless', () => {
    const navigator = { ...brands('Not A;Brand'), userAgent: `${WINDOWS} ${CHROME_LIKE}` };
    expect(identifyBrowser(navigator)).toEqual({ name: 'Google Chrome', version: '150.0.1.2' });
  });

  it.each([
    [`${WINDOWS} ${CHROME_LIKE} Edg/150.0.3.4`, 'Microsoft Edge', '150.0.3.4'],
    [`${WINDOWS} ${CHROME_LIKE} OPR/120.0`, 'Opera', '120.0'],
    [`${WINDOWS} Gecko/20100101 Firefox/145.0`, 'Firefox', '145.0'],
    [`${MAC} AppleWebKit/605.1.15 Version/19.1 Safari/605.1.15`, 'Safari', '19.1'],
    ['curl/8', 'Unknown', 'Unknown'],
  ])('reads %s', (userAgent, name, version) => {
    expect(identifyBrowser({ userAgent })).toEqual({ name, version });
  });
});

describe('identifyOs', () => {
  it('prefers userAgentData', () => {
    expect(identifyOs({ ...brands(), userAgent: MAC })).toBe('Windows');
  });

  it.each([
    [WINDOWS, 'Windows'],
    ['Mozilla/5.0 (Linux; Android 16)', 'Android'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)', 'iOS'],
    [MAC, 'macOS'],
    ['Mozilla/5.0 (X11; CrOS x86_64)', 'ChromeOS'],
    ['Mozilla/5.0 (X11; Linux x86_64)', 'Linux'],
    ['curl/8', 'Unknown'],
  ])('reads %s', (userAgent, os) => {
    expect(identifyOs({ userAgent })).toBe(os);
  });
});
