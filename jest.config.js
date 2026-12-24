module.exports = {
  preset: 'jest-expo',
  // Testes que renderizam telas passam do padrão de 5 s com a máquina ocupada
  testTimeout: 20000,
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|nativewind|react-native-svg)',
  ],
  moduleNameMapper: {
    '^react-native-modalize$': '<rootDir>/jest.modalizeMock.js',
    '\\.svg$': '<rootDir>/jest.svgMock.js',
    '^~/(.*)$': '<rootDir>/src/$1',
  },
};
