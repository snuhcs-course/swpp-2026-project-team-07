// AI-generated with OpenAI Codex, Iteration 2 (2026-10-14).
// Attribution: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-046
// Allow HTTP only for the USB-forwarded phone and Android emulator development hosts.
const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withAndroidStyles, withDangerousMod } = require('@expo/config-plugins');
const { assignStylesValue, getAppThemeGroup } = require('@expo/config-plugins/build/android/Styles');

const filename = 'outloud_local_network_security.xml';
const releaseContents = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">127.0.0.1</domain>
    <domain includeSubdomains="false">localhost</domain>
    <domain includeSubdomains="false">10.0.2.2</domain>
  </domain-config>
</network-security-config>
`;
// The debug build loads Metro from the development machine's LAN address.
const debugContents = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="true" />
</network-security-config>
`;
const storeContents = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
</network-security-config>
`;

module.exports = function withLocalBackendNetwork(config) {
  // OpenAI Codex, 2026-12-04: prevent Android's navigation-bar contrast scrim from
  // appearing as a gray strip behind the refresh dialog at the bottom of the screen.
  config = withAndroidStyles(config, value => {
    let styles = value.modResults;
    for (const [name, setting] of [
      ['android:enforceNavigationBarContrast', 'false'],
      ['android:navigationBarDividerColor', '@android:color/transparent'],
    ]) {
      styles = assignStylesValue(styles, { add: true, parent: getAppThemeGroup(), name, value: setting });
    }
    value.modResults = styles;
    return value;
  });
  config = withAndroidManifest(config, value => {
    const app = value.modResults.manifest.application?.[0];
    if (!app) throw new Error('OutLoud Android application manifest is missing.');
    app.$['android:networkSecurityConfig'] = '@xml/outloud_local_network_security';
    return value;
  });
  return withDangerousMod(config, ['android', async value => {
    const main = process.env.EXPO_PUBLIC_ACCESS_MODE === 'store' ? storeContents : releaseContents;
    for (const [variant, contents] of [['main', main], ['debug', debugContents]]) {
      const target = path.join(value.modRequest.platformProjectRoot, 'app', 'src', variant, 'res', 'xml', filename);
      await fs.promises.mkdir(path.dirname(target), { recursive: true });
      await fs.promises.writeFile(target, contents);
    }
    return value;
  }]);
};
