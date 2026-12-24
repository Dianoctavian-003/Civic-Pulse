const fs = require('node:fs');
const path = require('node:path');

const hasLocalPackage = (pkg) =>
  fs.existsSync(path.join(__dirname, 'node_modules', ...pkg.split('/')));

module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      [
        require.resolve('expo/internal/babel-preset'),
        {
          worklets: hasLocalPackage('react-native-worklets'),
          reanimated: hasLocalPackage('react-native-reanimated'),
          expoUi: hasLocalPackage('@expo/ui'),
        },
      ],
    ],
  };
};
