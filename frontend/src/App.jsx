import { useState, useEffect, useCallback } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import api from "./services/api";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import DevicesPage from "./pages/DevicesPage";
import GroupsPage from "./pages/GroupsPage";
import ReportsPage from "./pages/ReportsPage";
import ServiceCategoriesPage from "./pages/ServiceCategoriesPage";
import UsersPage from "./pages/UsersPage";
import SettingsPage from "./pages/SettingsPage";
import DashboardLayout from "./layouts/DashboardLayout";
import { usePreferences } from "./contexts/PreferencesContext";

const HOME_ROUTE_BY_PREF = {
  home: "/",
  devices: "/devices",
  reports: "/reports"
};

function App() {
  const { preferences } = usePreferences();
  const navigate = useNavigate();

  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("currentUser") || "null");
    } catch {
      return null;
    }
  });

  const [devices, setDevices] = useState([]);
  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [serviceCategories, setServiceCategories] = useState([]);
  const [serverInfo, setServerInfo] = useState(null);
  const [todayConnections, setTodayConnections] = useState(0);

  const fetchServerInfo = useCallback(async () => {
    try {
      const response = await api.get("/api/server-info");
      setServerInfo(response.data);
    } catch (err) {
      console.error("Erro ao buscar info do servidor:", err.response?.data || err.message);
    }
  }, []);

  const fetchTodayConnections = useCallback(async () => {
    try {
      const response = await api.get("/api/today-connections");
      setTodayConnections(response.data.count);
    } catch (err) {
      console.error("Erro ao buscar conexões de hoje:", err.response?.data || err.message);
    }
  }, []);

  const fetchDevices = useCallback(async () => {
    try {
      const response = await api.get("/api/devices");
      setDevices(response.data);
    } catch (err) {
      console.error("Erro ao buscar dispositivos:", err.response?.data || err.message);
    }
  }, []);

  const fetchGroups = useCallback(async () => {
    try {
      const response = await api.get("/api/groups");
      setGroups(response.data);
    } catch (err) {
      console.error("Erro ao buscar grupos:", err.response?.data || err.message);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const response = await api.get("/api/users");
      setUsers(response.data);
    } catch (err) {
      console.error("Erro ao buscar usuários:", err.response?.data || err.message);
    }
  }, []);

  const fetchServiceCategories = useCallback(async () => {
    try {
      const response = await api.get("/api/service-categories");
      setServiceCategories(response.data);
    } catch (err) {
      console.error("Erro ao buscar categorias:", err.response?.data || err.message);
    }
  }, []);

  const handleLogin = async (email, password, setError, setLoading) => {
    try {
      const response = await api.post("/api/auth/login", { email, password });
      const { token: newToken, user } = response.data;
      localStorage.setItem("token", newToken);
      localStorage.setItem("currentUser", JSON.stringify(user));
      setToken(newToken);
      setCurrentUser(user);
      window.dispatchEvent(new Event("auth:login"));
      navigate(HOME_ROUTE_BY_PREF[preferences.homePage] || "/", { replace: true });
    } catch (err) {
      const errorMsg = err.response?.data?.error || "Erro de conexão com o servidor";
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("currentUser");
    setToken(null);
    setCurrentUser(null);
    setDevices([]);
    setGroups([]);
    setUsers([]);
    setServiceCategories([]);
    setServerInfo(null);
    setTodayConnections(0);
    navigate("/login", { replace: true });
  }, [navigate]);

  useEffect(() => {
    const handleUnauthorized = () => {
      handleLogout();
    };
    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", handleUnauthorized);
  }, [handleLogout]);

  useEffect(() => {
    if (!token) return;

    fetchServerInfo();
    fetchTodayConnections();
    fetchDevices();
    fetchGroups();
    fetchServiceCategories();
    if (currentUser?.role === "admin") {
      fetchUsers();
    }

    const interval = setInterval(() => {
      fetchTodayConnections();
      fetchDevices();
      fetchGroups();
      fetchServiceCategories();
      if (currentUser?.role === "admin") {
        fetchUsers();
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [
    token,
    currentUser,
    fetchServerInfo,
    fetchTodayConnections,
    fetchDevices,
    fetchGroups,
    fetchServiceCategories,
    fetchUsers
  ]);

  if (!token) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage onLogin={handleLogin} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <DashboardLayout currentUser={currentUser} onLogout={handleLogout}>
      <Routes>
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route
          path="/"
          element={
            <DashboardPage
              devices={devices}
              users={users}
              todayConnections={todayConnections}
            />
          }
        />
        <Route
          path="/devices"
          element={
            <DevicesPage
              devices={devices}
              groups={groups}
              serverInfo={serverInfo}
              currentUser={currentUser}
              onRefreshDevices={fetchDevices}
              onRefreshServerInfo={fetchServerInfo}
            />
          }
        />
        <Route
          path="/groups"
          element={
            <GroupsPage
              groups={groups}
              currentUser={currentUser}
              onRefreshGroups={fetchGroups}
              onRefreshDevices={fetchDevices}
            />
          }
        />
        <Route
          path="/reports"
          element={<ReportsPage serviceCategories={serviceCategories} />}
        />
        <Route
          path="/service-categories"
          element={
            <ServiceCategoriesPage
              serviceCategories={serviceCategories}
              currentUser={currentUser}
              onRefreshCategories={fetchServiceCategories}
            />
          }
        />
        <Route
          path="/users"
          element={
            currentUser?.role === "admin" ? (
              <UsersPage users={users} onRefreshUsers={fetchUsers} />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="/settings"
          element={
            <SettingsPage
              currentUser={currentUser}
              setCurrentUser={setCurrentUser}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </DashboardLayout>
  );
}

export default App;
