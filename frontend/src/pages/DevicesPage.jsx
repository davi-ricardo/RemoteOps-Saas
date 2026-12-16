import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../services/api";
import DeviceTable from "../components/DeviceTable";
import Modal from "../components/Modal";
import { usePreferences } from "../contexts/PreferencesContext";
import { useToast } from "../contexts/ToastContext";

const DevicesPage = ({
  devices,
  groups,
  serverInfo,
  currentUser,
  onRefreshDevices,
  onRefreshServerInfo
}) => {
  const { preferences } = usePreferences();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filterGroupId, setFilterGroupId] = useState(searchParams.get("groupId") || "");
  const [editingDevice, setEditingDevice] = useState(null);
  const [newAlias, setNewAlias] = useState("");
  const [newGroupId, setNewGroupId] = useState("");

  const [editingServerInfo, setEditingServerInfo] = useState(false);
  const [editIdServer, setEditIdServer] = useState("");
  const [editRelayServer, setEditRelayServer] = useState("");
  const [editRustdeskKey, setEditRustdeskKey] = useState("");

  useEffect(() => {
    const paramGroup = searchParams.get("groupId") || "";
    setFilterGroupId(paramGroup);
  }, [searchParams]);

  useEffect(() => {
    if (!editingServerInfo && serverInfo) {
      setEditIdServer(serverInfo.idServer || "");
      setEditRelayServer(serverInfo.relayServer || "");
      setEditRustdeskKey(serverInfo.key || "");
    }
  }, [serverInfo, editingServerInfo]);

  const isLightTheme = () => {
    if (preferences.theme === "light") return true;
    if (preferences.theme === "system") {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    }
    return false;
  };
  const light = isLightTheme();

  const handleGroupFilterChange = (value) => {
    setFilterGroupId(value);
    if (value) {
      setSearchParams({ groupId: value });
    } else {
      setSearchParams({});
    }
  };

  const handleSaveAlias = async (e) => {
    e.preventDefault();
    try {
      await api.post("/api/alias", {
        device_id: editingDevice.device_id,
        alias: newAlias,
        group_id: newGroupId || null
      });
      setEditingDevice(null);
      await onRefreshDevices();
      toast.success("Dispositivo atualizado com sucesso!");
    } catch (err) {
      toast.error(err.response?.data?.error || "Erro ao salvar apelido do dispositivo");
    }
  };

  const handleSaveServerInfo = async (e) => {
    e.preventDefault();
    try {
      await api.put("/api/server-info", {
        idServer: editIdServer,
        relayServer: editRelayServer,
        key: editRustdeskKey
      });
      setEditingServerInfo(false);
      await onRefreshServerInfo();
      toast.success("Configurações do servidor atualizadas!");
    } catch (err) {
      toast.error(err.response?.data?.error || "Erro ao atualizar configurações do servidor");
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div
            className={`rounded-2xl bg-background-secondary border border-border p-6 transition-all duration-300 ${
              light ? "shadow-light-box" : ""
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-text">Configurações VPS</h3>
              {currentUser?.role === "admin" && (
                <button
                  type="button"
                  onClick={() => setEditingServerInfo(!editingServerInfo)}
                  className="px-4 py-2 text-sm bg-surface hover:bg-surface-hover text-text-secondary rounded-xl transition-all"
                >
                  {editingServerInfo ? "Cancelar" : "Editar"}
                </button>
              )}
            </div>

            {!editingServerInfo ? (
              <div className="space-y-4">
                <div>
                  <label className="text-xs text-text-muted uppercase">ID Server</label>
                  <code className="block mt-1 p-3 bg-surface rounded-lg text-pink-500 text-sm break-all">
                    {serverInfo?.idServer || "-"}
                  </code>
                </div>
                <div>
                  <label className="text-xs text-text-muted uppercase">Relay Server</label>
                  <code className="block mt-1 p-3 bg-surface rounded-lg text-pink-500 text-sm break-all">
                    {serverInfo?.relayServer || "-"}
                  </code>
                </div>
                <div>
                  <label className="text-xs text-text-muted uppercase">Key</label>
                  <code className="block mt-1 p-3 bg-surface rounded-lg text-pink-500 text-sm break-all">
                    {serverInfo?.key || "-"}
                  </code>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveServerInfo} className="space-y-4">
                <div>
                  <label className="text-sm text-text-secondary">ID Server</label>
                  <input
                    type="text"
                    value={editIdServer}
                    onChange={(e) => setEditIdServer(e.target.value)}
                    className="w-full mt-1 px-4 py-2 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <div>
                  <label className="text-sm text-text-secondary">Relay Server</label>
                  <input
                    type="text"
                    value={editRelayServer}
                    onChange={(e) => setEditRelayServer(e.target.value)}
                    className="w-full mt-1 px-4 py-2 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <div>
                  <label className="text-sm text-text-secondary">Key</label>
                  <textarea
                    value={editRustdeskKey}
                    onChange={(e) => setEditRustdeskKey(e.target.value)}
                    rows={3}
                    className="w-full mt-1 px-4 py-2 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 bg-gradient-to-r from-primary to-info text-white rounded-xl font-medium hover:opacity-90 transition-all"
                >
                  Salvar
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          <DeviceTable
            devices={devices}
            groups={groups}
            filterGroupId={filterGroupId}
            setFilterGroupId={handleGroupFilterChange}
            onEditDevice={(device) => {
              setEditingDevice(device);
              setNewAlias(device.alias || "");
              setNewGroupId(device.group_id || "");
            }}
          />
        </div>
      </div>

      <Modal
        isOpen={!!editingDevice}
        onClose={() => setEditingDevice(null)}
        title="Editar Dispositivo"
      >
        <form onSubmit={handleSaveAlias} className="space-y-4">
          <div>
            <label className="block text-sm text-text-secondary mb-2">
              Apelido (Nome amigável)
            </label>
            <input
              type="text"
              value={newAlias}
              onChange={(e) => setNewAlias(e.target.value)}
              placeholder="Ex: PC do Suporte"
              className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-sm text-text-secondary mb-2">
              Departamento / Grupo
            </label>
            <select
              value={newGroupId}
              onChange={(e) => setNewGroupId(e.target.value)}
              className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="">Nenhum (Geral)</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => setEditingDevice(null)}
              className="flex-1 py-3 bg-surface hover:bg-surface-hover text-text-secondary rounded-xl font-medium transition-all"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 py-3 bg-gradient-to-r from-primary to-info text-white rounded-xl font-medium hover:opacity-90 transition-all"
            >
              Salvar Alterações
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default DevicesPage;
