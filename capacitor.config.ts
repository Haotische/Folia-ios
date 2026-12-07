import type { CapacitorConfig } from '@capacitor/cli';

// Folia iOS Capacitor shell config.
// appId / appName / webDir follow folia-sonnet's Capacitor setup so the iOS
// build identifies as the same app as the author's Android demo.
// webDir points at the shell's own dist/, which scripts/prepare-dist.mjs
// fills with the folia-major web build output.

const config: CapacitorConfig = {
  appId: 'top.izuna.foliamajor',
  appName: 'Folia',
  webDir: 'dist',
  backgroundColor: '#09090b',
  server: {
    // Serve the bundled web app from https://localhost inside WKWebView,
    // mirroring sonnet's Android scheme choice.
    hostname: 'localhost',
    iosScheme: 'https',
    cleartext: false,
  },
  ios: {
    contentInset: 'never',
    backgroundColor: '#09090b',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 900,
      backgroundColor: '#09090b',
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: true,
      style: 'LIGHT',
      backgroundColor: '#09090b',
    },
  },
};

export default config;
