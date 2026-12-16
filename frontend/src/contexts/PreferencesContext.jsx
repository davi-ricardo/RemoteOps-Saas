import { createContext, useContext, useState, useEffect, useCallback } from "react";
import api from "../services/api";

const PreferencesContext = createContext();

const DEFAULT_PREFERENCES = {
  theme: "system",
  sidebar: "expanded",
  homePage: "home",
  itemsPerPage: "25",
  defaultSort: "newest",
  notifNewReport: true,
  notifSystemUpdates: true,
  notifAdminAlerts: true,
  notifPermissionChanges: true
};

const BOOLEAN_KEYS = new Set([
  "notifNewReport",
  "notifSystemUpdates",
  "notifAdminAlerts",
  "notifPermissionChanges"
]);

const normalizePreferences = (raw) => {
  const normalized = {};
  for (const [key, value] of Object.entries(raw || {})) {
    if (BOOLEAN_KEYS.has(key)) {
      if (value === "true" || value === true) normalized[key] = true;
      else if (value === "false" || value === false) normalized[key] = false;
    } else if (value !== undefined && value !== null) {
      normalized[key] = String(value);
    }
  }
  return normalized;
};

export const PreferencesProvider = ({ children }) => {
  const [preferences, setPreferences] = useState(() => {
    const saved = localStorage.getItem("userPreferences");
    if (saved) {
      try {
        return { ...DEFAULT_PREFERENCES, ...normalizePreferences(JSON.parse(saved)) };
      } catch {
        return DEFAULT_PREFERENCES;
      }
    }
    return DEFAULT_PREFERENCES;
  });

  const syncPreferencesFromApi = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const response = await api.get("/api/user-preferences");
      const remoteNormalized = normalizePreferences(response.data);
      setPreferences((prev) => {
        const merged = { ...DEFAULT_PREFERENCES, ...prev, ...remoteNormalized };
        localStorage.setItem("userPreferences", JSON.stringify(merged));
        return merged;
      });
    } catch {
      // Silencioso caso a sessão ainda não esteja pronta ou token inválido
    }
  }, []);

  useEffect(() => {
    syncPreferencesFromApi();

    const handleAuthLogin = () => {
      syncPreferencesFromApi();
    };
    window.addEventListener("auth:login", handleAuthLogin);
    return () => window.removeEventListener("auth:login", handleAuthLogin);
  }, [syncPreferencesFromApi]);

  // Aplicar tema automaticamente quando preferences.theme mudar
  useEffect(() => {
    const applyTheme = (theme) => {
      const root = document.documentElement;

      if (theme === "dark") {
        root.classList.add("dark");
        root.classList.remove("light");
      } else if (theme === "light") {
        root.classList.add("light");
        root.classList.remove("dark");
      } else {
        const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        if (prefersDark) {
          root.classList.add("dark");
          root.classList.remove("light");
        } else {
          root.classList.add("light");
          root.classList.remove("dark");
        }
      }
    };

    applyTheme(preferences.theme);

    if (preferences.theme === "system") {
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      const handleSystemThemeChange = () => applyTheme("system");
      mediaQuery.addEventListener("change", handleSystemThemeChange);
      return () => mediaQuery.removeEventListener("change", handleSystemThemeChange);
    }
  }, [preferences.theme]);

  // Salva preferências no estado local, localStorage e sincroniza com a API quando autenticado
  const savePreferences = useCallback(async (newPreferences) => {
    setPreferences((prev) => {
      const updated = { ...prev, ...newPreferences };
      localStorage.setItem("userPreferences", JSON.stringify(updated));
      return updated;
    });

    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      await api.put("/api/user-preferences", newPreferences);
    } catch {
      // Silencioso caso ainda não autenticado ou falha temporária de rede
    }
  }, []);

  const updatePreference = useCallback(
    (key, value) => savePreferences({ [key]: value }),
    [savePreferences]
  );

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        savePreferences,
        updatePreference,
        syncPreferencesFromApi
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = () => {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error("usePreferences must be used within a PreferencesProvider");
  }
  return context;
};
