import { useState } from "react";
import api from "../services/api";
import UsersTable from "../components/UsersTable";
import Modal from "../components/Modal";
import ConfirmDialog from "../components/ConfirmDialog";
import { usePreferences } from "../contexts/PreferencesContext";
import { useToast } from "../contexts/ToastContext";

const UsersPage = ({ users, onRefreshUsers }) => {
  const { preferences } = usePreferences();
  const { toast } = useToast();

  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPass, setNewUserPass] = useState("");
  const [newUserRole, setNewUserRole] = useState("user");

  const [editingUser, setEditingUser] = useState(null);
  const [editUserName, setEditUserName] = useState("");
  const [editUserEmail, setEditUserEmail] = useState("");
  const [editUserPass, setEditUserPass] = useState("");
  const [editUserRole, setEditUserRole] = useState("user");

  const [userToToggle, setUserToToggle] = useState(null);

  const isLightTheme = () => {
    if (preferences.theme === "light") return true;
    if (preferences.theme === "system") {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    }
    return false;
  };
  const light = isLightTheme();

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await api.post("/api/users", {
        username: newUserName,
        email: newUserEmail,
        password: newUserPass,
        role: newUserRole
      });
      setNewUserName("");
      setNewUserEmail("");
      setNewUserPass("");
      setNewUserRole("user");
      await onRefreshUsers();
      toast.success("Usuário criado com sucesso!");
    } catch (err) {
      toast.error(err.response?.data?.error || "Erro ao criar usuário");
    }
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    try {
      const userData = {
        username: editUserName,
        email: editUserEmail,
        role: editUserRole
      };
      if (editUserPass) {
        userData.password = editUserPass;
      }
      await api.put(`/api/users/${editingUser.id}`, userData);
      setEditingUser(null);
      setEditUserName("");
      setEditUserEmail("");
      setEditUserPass("");
      await onRefreshUsers();
      toast.success("Usuário atualizado com sucesso!");
    } catch (err) {
      toast.error(err.response?.data?.error || "Erro ao atualizar usuário");
    }
  };

  const handleConfirmToggleUser = async () => {
    if (!userToToggle) return;
    try {
      await api.put(`/api/users/${userToToggle.id}/toggle`);
      await onRefreshUsers();
      toast.success(
        userToToggle.is_active
          ? "Usuário desativado com sucesso!"
          : "Usuário ativado com sucesso!"
      );
    } catch (err) {
      toast.error(err.response?.data?.error || "Erro ao atualizar status do usuário");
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
            <h3 className="text-lg font-semibold text-text mb-4">Novo Usuário</h3>
            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-sm text-text-secondary mb-2">
                  Nome de Usuário
                </label>
                <input
                  type="text"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Nome de usuário (opcional)"
                  className="w-full px-4 py-2 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-2">E-mail</label>
                <input
                  type="email"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="email@exemplo.com"
                  className="w-full px-4 py-2 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-2">Senha</label>
                <input
                  type="password"
                  value={newUserPass}
                  onChange={(e) => setNewUserPass(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  minLength={8}
                  className="w-full px-4 py-2 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-2">Nível</label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value)}
                  className="w-full px-4 py-2 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                >
                  <option value="user">Usuário (Técnico)</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-gradient-to-r from-success to-emerald-600 text-white rounded-xl font-medium hover:opacity-90 transition-all"
              >
                Criar
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-2">
          <UsersTable
            users={users}
            onEditUser={(user) => {
              setEditingUser(user);
              setEditUserName(user.username || "");
              setEditUserEmail(user.email);
              setEditUserPass("");
              setEditUserRole(user.role);
            }}
            onToggleUserStatus={(user) => setUserToToggle(user)}
          />
        </div>
      </div>

      <Modal
        isOpen={!!editingUser}
        onClose={() => setEditingUser(null)}
        title="Editar Usuário"
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          <div>
            <label className="block text-sm text-text-secondary mb-2">Nome de Usuário</label>
            <input
              type="text"
              value={editUserName}
              onChange={(e) => setEditUserName(e.target.value)}
              className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
          <div>
            <label className="block text-sm text-text-secondary mb-2">E-mail</label>
            <input
              type="email"
              value={editUserEmail}
              onChange={(e) => setEditUserEmail(e.target.value)}
              className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
              required
            />
          </div>
          <div>
            <label className="block text-sm text-text-secondary mb-2">
              Nova Senha (opcional)
            </label>
            <input
              type="password"
              value={editUserPass}
              onChange={(e) => setEditUserPass(e.target.value)}
              placeholder="Deixe vazio para manter a atual"
              className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
          <div>
            <label className="block text-sm text-text-secondary mb-2">Nível</label>
            <select
              value={editUserRole}
              onChange={(e) => setEditUserRole(e.target.value)}
              className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="user">Usuário (Técnico)</option>
              <option value="admin">Administrador</option>
            </select>
          </div>
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="flex-1 py-3 bg-surface hover:bg-surface-hover text-text-secondary rounded-xl font-medium transition-all"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 py-3 bg-gradient-to-r from-primary to-info text-white rounded-xl font-medium hover:opacity-90 transition-all"
            >
              Salvar
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!userToToggle}
        onClose={() => setUserToToggle(null)}
        onConfirm={handleConfirmToggleUser}
        title={userToToggle?.is_active ? "Desativar Usuário" : "Ativar Usuário"}
        message={
          userToToggle?.is_active
            ? `Deseja desativar o usuário "${userToToggle?.username || userToToggle?.email}"?`
            : `Deseja ativar o usuário "${userToToggle?.username || userToToggle?.email}"?`
        }
        confirmLabel={userToToggle?.is_active ? "Desativar" : "Ativar"}
        variant={userToToggle?.is_active ? "danger" : "primary"}
      />
    </div>
  );
};

export default UsersPage;
