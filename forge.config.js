const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');

module.exports = {
  packagerConfig: {
    asar: true,
    executableName: 'Astral',
    icon: './assets/tempLogo', // Forge looks for the best extension automatically
    dir: './'
  },
  rebuildConfig: {},
  makers: [
    {
      name: 'electron-forge-maker-appimage',
      config: {
        arch: 'x64',
        options: {
          icon: './assets/tempLogo.png'
        }
      }
    },
    {
      name: '@electron-forge/maker-zip',
      platforms: ['linux'],
    }
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-auto-unpack-natives',
      config: {},
    },
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};