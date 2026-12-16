import { createContext, useContext, useState } from "react";
import { usePreferences } from "./PreferencesContext";

const NotificationsContext = createContext();

// Mapeia tipo de notificação para chave de preferência
const typeToPrefKey = {
  new_report: "notifNewReport",
  system_update: "notifSystemUpdates",
  admin_alert: "notifAdminAlerts",
  permission_change: "notifPermissionChanges"
};

export const NotificationsProvider = ({ children }) => {
  const [notifications, setNotifications] = useState([]);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const { preferences } = usePreferences();

  const unreadCount = notifications.filter((n) => {
    const prefKey = typeToPrefKey[n.type];
    return !n.read && preferences[prefKey] !== false;
  }).length;

  const markAsRead = (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const addNotification = (notification) => {
    setNotifications((prev) => [
      { ...notification, id: Date.now(), read: false, createdAt: new Date() },
      ...prev,
    ]);
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  return (
    <NotificationsContext.Provider
      value={{
        notifications,
        unreadCount,
        isPanelOpen,
        setIsPanelOpen,
        markAsRead,
        markAllAsRead,
        addNotification,
        clearAllNotifications,
      }}
    >
      {children}
    </NotificationsContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error("useNotifications must be used within a NotificationsProvider");
  }
  return context;
};