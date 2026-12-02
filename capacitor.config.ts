import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'jp.marutsuke.sensei',
  appName: '丸つけ先生',
  webDir: 'dist',
  ios: {
    contentInset: 'never',
    allowsLinkPreview: false,
    scrollEnabled: true,
    backgroundColor: '#f8fafc',
  },
  server: {
    cleartext: true,
  },
};

export default config;
