import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'tn.smarthealthcare.mobile',
  appName: 'SmartHealthCare',
  webDir: 'dist/smart-healthcare-mobile/browser',
  server: {
    androidScheme: 'http',
    cleartext: true
  },
  android: {
    allowMixedContent: true
  }
};

export default config;
