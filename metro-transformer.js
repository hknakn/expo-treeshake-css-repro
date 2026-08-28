// Mimics what CSS-in-JS transformers do on native (uniwind, Unistyles, NativeWind):
// replace a stylesheet's contents with a real JS module, and hand it to the JS worker
// under a `.js` path so it is transformed as JavaScript rather than as CSS.
const upstream = require('@expo/metro-config/build/transform-worker/transform-worker');

async function transform(config, projectRoot, filePath, data, options) {
  if (!filePath.endsWith('.css')) {
    return upstream.transform(config, projectRoot, filePath, data, options);
  }

  const js = Buffer.from(
    [
      `import { registerStyles } from './styles-runtime';`,
      `registerStyles(${JSON.stringify(data.toString('utf8'))});`,
    ].join('\n'),
    'utf8'
  );

  return upstream.transform(config, projectRoot, `${filePath}.js`, js, options);
}

module.exports = { transform, getCacheKey: upstream.getCacheKey };
