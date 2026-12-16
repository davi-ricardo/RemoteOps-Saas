import { useState } from "react";
import api from "../services/api";
import ServiceCategoriesTable from "../components/ServiceCategoriesTable";
import ConfirmDialog from "../components/ConfirmDialog";
import { usePreferences } from "../contexts/PreferencesContext";
import { useToast } from "../contexts/ToastContext";

const ServiceCategoriesPage = ({
  serviceCategories,
  currentUser,
  onRefreshCategories
}) => {
  const { preferences } = usePreferences();
  const { toast } = useToast();

  const [editingCategory, setEditingCategory] = useState(null);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDesc, setNewCategoryDesc] = useState("");
  const [categoryToDelete, setCategoryToDelete] = useState(null);

  const isAdmin = currentUser?.role === "admin";

  const isLightTheme = () => {
    if (preferences.theme === "light") return true;
    if (preferences.theme === "system") {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    }
    return false;
  };
  const light = isLightTheme();

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      if (editingCategory) {
        await api.put(`/api/service-categories/${editingCategory.id}`, {
          name: newCategoryName,
          description: newCategoryDesc
        });
        toast.success("Tipo de serviço atualizado com sucesso!");
      } else {
        await api.post("/api/service-categories", {
          name: newCategoryName,
          description: newCategoryDesc
        });
        toast.success("Tipo de serviço criado com sucesso!");
      }
      setNewCategoryName("");
      setNewCategoryDesc("");
      setEditingCategory(null);
      await onRefreshCategories();
    } catch (err) {
      toast.error(err.response?.data?.error || "Erro ao gerenciar categoria");
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!categoryToDelete) return;
    try {
      await api.delete(`/api/service-categories/${categoryToDelete.id}`);
      await onRefreshCategories();
      toast.success("Tipo de serviço excluído com sucesso!");
    } catch (err) {
      toast.error(err.response?.data?.error || "Erro ao excluir categoria");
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
                {editingCategory ? "Editar Tipo" : "Novo Tipo de Serviço"}
              </h3>
              <form onSubmit={handleSaveCategory} className="space-y-4">
                <div>
                  <label className="block text-sm text-text-secondary mb-2">Nome</label>
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Ex: Problema na impressora"
                    className="w-full px-4 py-2 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm text-text-secondary mb-2">Descrição</label>
                  <textarea
                    value={newCategoryDesc}
                    onChange={(e) => setNewCategoryDesc(e.target.value)}
                    placeholder="Descrição da categoria"
                    rows={3}
                    className="w-full px-4 py-2 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <div className="flex gap-2">
                  {editingCategory && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCategory(null);
                        setNewCategoryName("");
                        setNewCategoryDesc("");
                      }}
                      className="flex-1 py-2 bg-surface hover:bg-surface-hover text-text-secondary rounded-xl font-medium transition-all"
                    >
                      Cancelar
                    </button>
                  )}
                  <button
                    type="submit"
                    className={`py-2 bg-gradient-to-r from-success to-emerald-600 text-white rounded-xl font-medium hover:opacity-90 transition-all ${
                      editingCategory ? "flex-1" : "w-full"
                    }`}
                  >
                    {editingCategory ? "Atualizar" : "Criar Tipo"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className={isAdmin ? "lg:col-span-2" : ""}>
          <ServiceCategoriesTable
            serviceCategories={serviceCategories}
            canManage={isAdmin}
            onEditCategory={(category) => {
              setEditingCategory(category);
              setNewCategoryName(category.name);
              setNewCategoryDesc(category.description || "");
            }}
            onDeleteCategory={(category) => setCategoryToDelete(category)}
          />
        </div>
      </div>

      <ConfirmDialog
        isOpen={!!categoryToDelete}
        onClose={() => setCategoryToDelete(null)}
        onConfirm={handleConfirmDeleteCategory}
        title="Excluir Tipo de Serviço"
        message={`Deseja excluir a categoria "${categoryToDelete?.name || ""}"? Logs vinculados ficarão sem categoria.`}
        confirmLabel="Excluir"
      />
    </div>
  );
};

export default ServiceCategoriesPage;
