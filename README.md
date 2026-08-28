# Tree shaking emits an unwrapped module for `.css` files a transformer turned into JS

Minimal reproduction for `@expo/metro-config`: with `EXPO_UNSTABLE_TREE_SHAKING=1`, a `.css` file
whose contents a Metro transformer replaced with JavaScript is emitted **without its `__d(...)`
wrapper and with its ESM `import` untransformed**, so the bundle no longer compiles.

Stock Expo SDK 57, no patches.

## What the repro contains

`metro-transformer.js` is a ~15 line transformer that does what CSS-in-JS libraries do on native
(uniwind, Unistyles, NativeWind): it replaces a stylesheet's contents with a real JS module and
hands it to the JS worker under a `.js` path.

```js
return upstream.transform(config, projectRoot, `${filePath}.js`, js, options);
```

The module keeps its `.css` path in the graph.

## Steps

```bash
npm install

# 1. baseline — tree shaking off
npx expo export:embed --platform ios --dev false --entry-file index.js \
  --bundle-output /tmp/off.js --assets-dest /tmp/assets-off --minify false

# 2. tree shaking on
EXPO_UNSTABLE_TREE_SHAKING=1 EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH=1 \
npx expo export:embed --platform ios --dev false --entry-file index.js \
  --bundle-output /tmp/on.js --assets-dest /tmp/assets-on --minify false

# 3. compile both with Hermes
HERMESC=node_modules/hermes-compiler/hermesc/osx-bin/hermesc
$HERMESC -emit-binary -O -out /tmp/off.hbc /tmp/off.js   # succeeds
$HERMESC -emit-binary -O -out /tmp/on.hbc  /tmp/on.js    # fails
```

## Expected

Both bundles compile.

## Actual

Step 3 fails on the tree-shaken bundle:

```
/tmp/on.js:54982:1: error: 'import' statement requires module mode
import { registerStyles } from './styles-runtime';
^~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
Emitted 1 errors. exiting.
```

`grep -n "registerStyles" /tmp/on.js` shows why — the module is emitted unwrapped, and `__d`'s
trailing arguments are spliced onto the call:

```js
"use strict";

import { registerStyles } from './styles-runtime';
registerStyles(".container {\n  background-color: white;\n}\n",524,[525]);
```

For comparison, with tree shaking off the same module is emitted correctly:

```js
__d(function (global, require, _$$_IMPORT_DEFAULT, _$$_IMPORT_ALL, module, exports, _dependencyMap) {
  "use strict";
  var _stylesRuntime = require(_dependencyMap[0]);
  (0, _stylesRuntime.registerStyles)(".container {\n  background-color: white;\n}\n");
},580,[581]);
```

## Where it comes from

`reconcileTransformSerializerPlugin.transformDependencyOutput` skips any module whose path matches
`/\.(s?css|sass)$/` (added in expo/expo#31304 so the built-in CSS pipeline works under tree
shaking). Reconcile is what applies `experimentalImportSupport` and wraps the module via
`JsFileWrapping.wrapModule`, so skipping it by file extension leaves a third-party transformer's
JS output unwrapped and still using ESM syntax.

Modules produced by the built-in CSS pipeline are synthesized by `transformShim`, which wraps them
itself and attaches no `reconcile` settings — so the two cases are distinguishable, though
expo/expo#49493 notes the extension assumption also exists elsewhere in the transformer and cache.

## Environment

- expo 57.0.18, @expo/metro-config 57.0.12, react-native 0.86.3
- macOS 26.6, node 24.9.0
