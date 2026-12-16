import { useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import { usePreferences } from "../contexts/PreferencesContext";

const ROUTE_TITLES = {
  "/": "Dashboard",
  "/devices": "Dispositivos",
  "/groups": "Grupos",
  "/reports": "Relatórios",
  "/service-categories": "Tipos de Serviço",
  "/users": "Usuários",
  "/settings": "Configurações"
};

const DashboardLayout = ({ currentUser, onLogout, children }) => {
  const { preferences } = usePreferences();
  const { pathname } = useLocation();
  const isSidebarCompact = preferences.sidebar === "compact";
  const title = ROUTE_TITLES[pathname] || "Dashboard";

  return (
    <div className="min-h-screen transition-all duration-200">
      <Sidebar currentUser={currentUser} isCompact={isSidebarCompact} />
      <Topbar
        title={title}
        onLogout={onLogout}
        isSidebarCompact={isSidebarCompact}
      />
      <main
        className={`pt-24 min-h-screen p-6 transition-all duration-200 ${
          isSidebarCompact ? "ml-20" : "ml-64"
        }`}
      >
        {children}
      </main>
    </div>
  );
};

export default DashboardLayout;
