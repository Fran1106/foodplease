import type { CapacitorConfig } from '@capacitor/cli'

// Capacitor empaqueta la misma app web (carpeta dist) como aplicación Android o iOS.
const config: CapacitorConfig = {
  appId: 'cl.foodplease.app',
  appName: 'FoodPlease',
  webDir: 'dist',
}

export default config
