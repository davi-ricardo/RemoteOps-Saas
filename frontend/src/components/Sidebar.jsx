import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Monitor,
  FolderTree,
  ChartColumn,
  Tags,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { usePreferences } from "../contexts/PreferencesContext";

const Sidebar = ({ currentUser, isCompact }) => {
  const { preferences, savePreferences } = usePreferences();

  const toggleSidebar = () => {
    const newSidebar = preferences.sidebar === "compact" ? "expanded" : "compact";
    savePreferences({ sidebar: newSidebar });
  };

  const menuItems = [
    { path: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
    { path: "/devices", label: "Dispositivos", icon: Monitor },
    { path: "/groups", label: "Grupos", icon: FolderTree },
    { path: "/reports", label: "Relatórios", icon: ChartColumn },
    { path: "/service-categories", label: "Tipos de Serviço", icon: Tags },
    ...(currentUser?.role === "admin"
      ? [{ path: "/users", label: "Usuários", icon: Users }]
      : []),
    { path: "/settings", label: "Configurações", icon: Settings }
  ];

  const isLightTheme = () => {
    if (preferences.theme === "light") return true;
    if (preferences.theme === "system") {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    }
    return false;
  };

  const active = isLightTheme();

  const sidebarBg = active
    ? "bg-[#f0f7ff] border-[#b8daff]"
    : "bg-sidebar-background";
  const sidebarActive = active
    ? "bg-[#dbeafe] text-[#1d4ed8] border-l-4 border-[#60a5fa]"
    : "bg-blue-900/30 text-blue-400 shadow-[0_0_40px_rgba(59,130,246,0.7)] border border-blue-500/40";
  const sidebarHover = active
    ? "text-[#1e40af] hover:bg-[#e0f2fe]"
    : "text-sidebar-text hover:text-text hover:bg-sidebar-surface";

  return (
    <aside
      className={`${
        isCompact ? "w-20" : "w-64"
      } h-screen ${sidebarBg} backdrop-blur-md border-r border-border flex flex-col fixed left-0 top-0 z-40 transition-all duration-300`}
    >
      {/* Logo */}
      <div
        className={`p-6 border-b border-border flex items-center ${
          isCompact ? "justify-center" : "gap-3"
        }`}
      >
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-info flex items-center justify-center text-white shrink-0">
          <Monitor className="w-5 h-5" />
        </div>
        {!isCompact && (
          <div>
            <h2
              className={`text-xl font-bold ${
                active ? "text-[#1e40af]" : "text-text"
              }`}
            >
              RemoteOps
            </h2>
            <p className="text-xs text-text-muted">Enterprise Panel</p>
          </div>
        )}
      </div>

      {/* Menu Items */}
      <nav aria-label="Menu principal" className="flex-1 p-4 space-y-2 overflow-y-auto">
        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            aria-label={item.label}
            title={isCompact ? item.label : undefined}
            className={({ isActive }) =>
              `w-full flex items-center ${
                isCompact ? "justify-center" : "gap-3"
              } px-4 py-3 rounded-xl transition-all duration-200 ${
                isActive ? sidebarActive : sidebarHover
              }`
            }
          >
            <item.icon size={20} />
            {!isCompact && <span className="font-medium">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Toggle de Sidebar */}
      <div className="px-4 pb-4 border-t border-border pt-4">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={isCompact ? "Expandir menu lateral" : "Recolher menu lateral"}
          className={`w-full flex items-center ${
            isCompact ? "justify-center" : "gap-2"
          } text-text-secondary hover:text-text transition-colors`}
        >
          {isCompact ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          {!isCompact && <span className="text-sm">Recolher menu</span>}
        </button>
      </div>

      {/* User Profile */}
      <div className="p-4 border-t border-border">
        <div
          className={`flex items-center ${
            isCompact ? "justify-center" : "gap-3"
          } p-3 bg-sidebar-surface rounded-xl`}
        >
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-info flex items-center justify-center font-bold text-white shrink-0">
            {currentUser?.username?.[0]?.toUpperCase() || "U"}
          </div>
          {!isCompact && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-text truncate">
                {currentUser?.username || "Usuário"}
              </p>
              <p className="text-xs text-text-muted capitalize">
                {currentUser?.role || "user"}
              </p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
