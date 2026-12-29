import { expect, it } from 'vitest';
import packageJson from '../package.json?raw';
import { APP_VERSION } from './version';

it('matches the version in package.json', () => {
  expect(JSON.parse(packageJson)).toMatchObject({ version: APP_VERSION });
});
