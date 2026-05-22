import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.eboutique.manager',
  appName: 'E-Boutique Manager Pro',
  webDir: 'dist',
  server: {
    hostname: 'localhost',
    androidScheme: 'https'
  }
};

export default config;
