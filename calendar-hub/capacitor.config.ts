import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "cz.al.kalendar",
  appName: "Kalendář A+L",
  webDir: "out",
  backgroundColor: "#261810",
  server: {
    androidScheme: "https",
  },
  plugins: {
    CapacitorUpdater: {
      autoUpdate: false,
      statsUrl: "",
      builtinMinimum: false,
      resetWhenUpdate: true,
    },
    LocalNotifications: {
      smallIcon: "ic_stat_calendar",
      iconColor: "#c94444",
    },
  },
};

export default config;
