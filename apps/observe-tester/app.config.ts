import { ConfigContext, ExpoConfig } from '@expo/config';
import 'tsx/cjs';

// Consent test builds: `OBSERVE_CONSENT` sets the `consent` option of the expo-observe plugin,
// `OBSERVE_UPDATES_ENABLED=false` turns off expo-updates, which also creates the installation ID,
// and `OBSERVE_APP_VERSION` overrides the app version to simulate an upgrade.
const {
  OBSERVE_CONSENT,
  OBSERVE_UPDATES_ENABLED,
  OBSERVE_APP_VERSION,
  OBSERVE_E2E_PROJECT_ID: projectId,
  OBSERVE_E2E_NAVIGATION,
  OBSERVE_E2E_UPDATE_CHANNEL,
} = process.env;

const config = ({ config }: ConfigContext): ExpoConfig => {
  return {
    ...config,
    name: 'Observe',
    slug: 'observability',
    version: OBSERVE_APP_VERSION ?? config.version,
    updates: {
      ...config.updates,
      ...(projectId && {
        url: `https://u.expo.dev/${projectId}`,
        checkAutomatically: 'NEVER',
      }),
      ...(projectId &&
        OBSERVE_E2E_UPDATE_CHANNEL && {
          requestHeaders: {
            ...config.updates?.requestHeaders,
            'expo-channel-name': OBSERVE_E2E_UPDATE_CHANNEL,
          },
        }),
      ...(OBSERVE_UPDATES_ENABLED === 'false' && { enabled: false }),
    },
    plugins: projectId
      ? config.plugins
      : [...(config.plugins ?? []), ['expo-observe', { consent: OBSERVE_CONSENT || undefined }]],
    extra: {
      ...config.extra,
      ...(projectId && { observeE2E: OBSERVE_E2E_NAVIGATION ?? 'router' }),
      eas: {
        ...config.extra?.eas,
        ...(projectId && { projectId }),
        observe: {
          endpointUrl:
            process.env.OBSERVE_ENV === 'staging'
              ? 'https://staging-o.expo.dev/'
              : 'https://o.expo.dev/',
        },
      },
    },
  };
};

export default config;
