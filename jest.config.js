/** Jest via jest-expo (SDK 58). Pure engine tests live in src/lib/__tests__. */
module.exports = {
  preset: 'jest-expo',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};
