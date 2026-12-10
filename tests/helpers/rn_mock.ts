/**
 * @file tests/helpers/rn_mock.ts
 * @description In-memory mock of react-native for Node.js test execution.
 */

export const Platform = {
  OS: 'android',
  select: <T>(obj: { android?: T; default?: T } | null | undefined): T | null =>
    (obj && (obj.android !== undefined ? obj.android : obj.default)) || null,
};

export default {
  Platform,
};
