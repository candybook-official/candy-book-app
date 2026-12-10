const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname)

// Cache transforms per project; the machine-wide Metro cache can serve stale transforms from other projects.
config.cacheStores = ({ FileStore }) => [
  new FileStore({ root: path.join(__dirname, 'node_modules', '.cache', 'metro') }),
]

// Privy: `jose` must resolve to its browser build, and `isows` / `zustand` without package exports.
const previous = config.resolver.resolveRequest
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const next = previous ?? context.resolveRequest
  if (moduleName === 'jose') return next({ ...context, unstable_conditionNames: ['browser'] }, moduleName, platform)
  if (moduleName === 'isows' || moduleName.startsWith('zustand'))
    return next({ ...context, unstable_enablePackageExports: false }, moduleName, platform)
  return next(context, moduleName, platform)
}

module.exports = config
