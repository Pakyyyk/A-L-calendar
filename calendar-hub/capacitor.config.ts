import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "cz.al.kalendar",
  appName: "Kalendář A+L",
  webDir: "out",
  backgroundColor: "#261810",
  server: {
    androidScheme: "https",
  },
};

export default config;
