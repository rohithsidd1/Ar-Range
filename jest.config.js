module.exports = {
  preset: 'react-native',
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  testMatch: ['**/__tests__/**/*.test.(ts|tsx)'],
  // `@react-navigation/elements` (pulled in by native-stack) imports a PNG, and
  // the navigators ship untranspiled ESM. Both are only reachable from the one
  // suite that mounts a real navigator tree —
  // `src/navigation/__tests__/rootStack.test.tsx` — which asserts the shell's
  // actual push/pop behaviour rather than reading its source.
  moduleNameMapper: {
    '\\.(png|jpg|jpeg|gif|webp|svg|ttf)$':
      '<rootDir>/src/navigation/__tests__/helpers/assetMock.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!(jest-)?@?react-native|@react-native-community|@react-navigation|react-native-.*)',
  ],
};