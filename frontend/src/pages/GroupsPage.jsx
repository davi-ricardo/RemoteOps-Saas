import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import GroupsTable from "../components/GroupsTable";
import ConfirmDialog from "../components/ConfirmDialog";
import { usePreferences } from "../contexts/PreferencesContext";
import { useToast } from "../contexts/ToastContext";

const GroupsPage = ({ groups, currentUser, onRefreshGroups, onRefreshDevices }) => {
  const { preferences } = usePreferences();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [editingGroup, setEditingGroup] = useState(null);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDesc, setNewGroupDesc] = useState("");
  const [groupToDelete, setGroupToDelete] = useState(null);

  const isAdmin = currentUser?.role === "admin";

  const isLightTheme = () => {
    if (preferences.theme === "light") return true;
    if (preferences.theme === "system") {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    }
    return false;
  };
  const light = isLightTheme();

  const handleSaveGroup = async (e) => {
    e.preventDefault();
    try {
      if (editingGroup) {
        await api.put(`/api/groups/${editingGroup.id}`, {
          name: newGroupName,
          description: newGroupDesc
        });
        toast.success("Grupo atualizado com sucesso!");
      } else {
        await api.post("/api/groups", {
          name: newGroupName,
          description: newGroupDesc
        });
        toast.success("Grupo criado com sucesso!");
      }
      setNewGroupName("");
      setNewGroupDesc("");
      setEditingGroup(null);
      await onRefreshGroups();
    } catch (err) {
      toast.error(err.response?.data?.error || "Erro ao gerenciar grupo");
    }
  };

  const handleConfirmDeleteGroup = async () => {
    if (!groupToDelete) return;
    try {
      await api.delete(`/api/groups/${groupToDelete.id}`);
      await onRefreshGroups();
      await onRefreshDevices();
      toast.success("Grupo excluído com sucesso!");
    } catch (err) {
      toast.error(err.response?.data?.error || "Erro ao excluir grupo");
    }
  };

  return (
    <div className="space-y-6">
      <div className={`grid grid-cols-1 ${isAdmin ? "lg:grid-cols-3" : ""} gap-6`}>
        {isAdmin && (
          <div className="lg:col-span-1">
            <div
              className={`rounded-2xl bg-background-secondary border border-border p-6 transition-all duration-300 ${
                light ? "shadow-light-box" : ""
              }`}
            >
              <h3 className="text-lg font-semibold text-text mb-4">
                {editingGroup ? "Editar Grupo" : "Novo Grupo"}
              </h3>
              <form onSubmit={handleSaveGroup} className="space-y-4">
                <div>
                  <label className="block text-sm text-text-secondary mb-2">
                    Nome do Departamento
                  </label>
                  <input
                    type="text"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="Ex: RH"
                    className="w-full px-4 py-2 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm text-text-secondary mb-2">Descrição</label>
                  <textarea
                    value={newGroupDesc}
                    onChange={(e) => setNewGroupDesc(e.target.value)}
                    placeholder="Descrição do grupo"
                    rows={3}
                    className="w-full px-4 py-2 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <div className="flex gap-2">
                  {editingGroup && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGroup(null);
                        setNewGroupName("");
                        setNewGroupDesc("");
                      }}
                      className="flex-1 py-2 bg-surface hover:bg-surface-hover text-text-secondary rounded-xl font-medium transition-all"
                    >
                      Cancelar
                    </button>
                  )}
                  <button
                    type="submit"
                    className={`py-2 bg-gradient-to-r from-success to-emerald-600 text-white rounded-xl font-medium hover:opacity-90 transition-all ${
                      editingGroup ? "flex-1" : "w-full"
                    }`}
                  >
                    {editingGroup ? "Atualizar" : "Criar Grupo"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className={isAdmin ? "lg:col-span-2" : ""}>
          <GroupsTable
            groups={groups}
            canManage={isAdmin}
            onEditGroup={(group) => {
              setEditingGroup(group);
              setNewGroupName(group.name);
              setNewGroupDesc(group.description || "");
            }}
            onDeleteGroup={(group) => setGroupToDelete(group)}
            onViewDevices={(groupId) => navigate(`/devices?groupId=${groupId}`)}
          />
        </div>
      </div>

      <ConfirmDialog
        isOpen={!!groupToDelete}
        onClose={() => setGroupToDelete(null)}
        onConfirm={handleConfirmDeleteGroup}
        title="Excluir Grupo"
        message={`Deseja excluir o grupo "${groupToDelete?.name || ""}"? Dispositivos vinculados ficarão sem grupo.`}
        confirmLabel="Excluir"
      />
    </div>
  );
};

export default GroupsPage;
