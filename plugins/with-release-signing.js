// Signs Android release builds with your own upload key instead of the debug key.
// The key's details are read from ~/.gradle/gradle.properties (never from this repo):
//   CANDYBOOK_UPLOAD_STORE_FILE=/home/you/keys/candybook-upload.keystore
//   CANDYBOOK_UPLOAD_STORE_PASSWORD=...
//   CANDYBOOK_UPLOAD_KEY_ALIAS=candybook
//   CANDYBOOK_UPLOAD_KEY_PASSWORD=...
// Runs on every `npx expo prebuild`, so the setting survives regenerating the android folder.
const { withAppBuildGradle } = require('expo/config-plugins')

const RELEASE_CONFIG = `
        release {
            if (project.hasProperty('CANDYBOOK_UPLOAD_STORE_FILE')) {
                storeFile file(CANDYBOOK_UPLOAD_STORE_FILE)
                storePassword CANDYBOOK_UPLOAD_STORE_PASSWORD
                keyAlias CANDYBOOK_UPLOAD_KEY_ALIAS
                keyPassword CANDYBOOK_UPLOAD_KEY_PASSWORD
            }
        }`

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents
    if (src.includes('CANDYBOOK_UPLOAD_STORE_FILE')) return cfg

    // 1. Add a "release" signing config next to the debug one.
    src = src.replace(/signingConfigs\s*\{/, (m) => `${m}${RELEASE_CONFIG}`)

    // 2. Make the release build type use it (only when the key is set up; otherwise say so loudly).
    const buildTypes = src.indexOf('buildTypes {')
    const release = src.indexOf('release {', buildTypes)
    const line = 'signingConfig signingConfigs.debug'
    const at = src.indexOf(line, release)
    if (buildTypes < 0 || release < 0 || at < 0) {
      throw new Error('with-release-signing: could not find the release build type in android/app/build.gradle')
    }
    const use = `if (project.hasProperty('CANDYBOOK_UPLOAD_STORE_FILE')) {
                signingConfig signingConfigs.release
            } else {
                println("WARNING: CANDYBOOK_UPLOAD_STORE_FILE is not set in ~/.gradle/gradle.properties, so this release is signed with the DEBUG key. The dApp Store will not accept it.")
                signingConfig signingConfigs.debug
            }`
    src = src.slice(0, at) + use + src.slice(at + line.length)

    cfg.modResults.contents = src
    return cfg
  })
}
