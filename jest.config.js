const fs = require('node:fs');
const path = require('node:path');
const jestExpoPreset = require('jest-expo/jest-preset');

const expoNestedNodeModules = path.join(
  __dirname,
  'node_modules',
  'expo',
  'node_modules'
);

const nestedModuleMappings = {};
if (fs.existsSync(expoNestedNodeModules)) {
  for (const pkg of [
    'expo-modules-core',
    'expo-asset',
    'expo-constants',
    'expo-file-system',
    'expo-keep-awake',
  ]) {
    const topLevelPath = path.join(__dirname, 'node_modules', pkg);
    const nestedPath = path.join(expoNestedNodeModules, pkg);
    if (!fs.existsSync(topLevelPath) && fs.existsSync(nestedPath)) {
      nestedModuleMappings[`^${pkg}$`] = nestedPath;
      nestedModuleMappings[`^${pkg}/(.*)$`] = `${nestedPath}/$1`;
    }
  }
}

module.exports = {
  preset: 'jest-expo',
  testPathIgnorePatterns: ['/node_modules/', '/.expo/'],
  moduleNameMapper: {
    ...jestExpoPreset.moduleNameMapper,
    ...nestedModuleMappings,
  },
};
