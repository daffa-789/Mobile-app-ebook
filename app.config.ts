import type { ConfigContext, ExpoConfig } from 'expo/config';

const isDevelopmentBuild =
  process.env.APP_VARIANT === 'development' ||
  (process.env.APP_VARIANT === undefined && process.env.NODE_ENV === 'development');

export default ({ config }: ConfigContext) => ({
  ...config,
  plugins: (config.plugins || []).map((plugin: NonNullable<ExpoConfig['plugins']>[number]) => {
    if (!Array.isArray(plugin) || plugin[0] !== 'expo-build-properties') return plugin;

    const name = plugin[0];
    const rawOptions: unknown = plugin[1];
    const options =
      rawOptions && typeof rawOptions === 'object'
        ? (rawOptions as Record<string, unknown>)
        : {};
    const rawAndroid = options.android;
    const android =
      rawAndroid && typeof rawAndroid === 'object'
        ? (rawAndroid as Record<string, unknown>)
        : {};
    return [
      name,
      {
        ...options,
        android: {
          ...android,
          usesCleartextTraffic: isDevelopmentBuild,
        },
      },
    ];
  }),
});
