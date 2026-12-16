import { useState, useEffect, useCallback } from "react";
import { Search } from "lucide-react";
import api from "../services/api";
import ReportsTable from "../components/ReportsTable";
import Modal from "../components/Modal";
import { usePreferences } from "../contexts/PreferencesContext";
import { useToast } from "../contexts/ToastContext";

const ReportsPage = ({ serviceCategories }) => {
  const { preferences } = usePreferences();
  const { toast } = useToast();

  const [reports, setReports] = useState([]);
  const [editingLog, setEditingLog] = useState(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [exportMonth, setExportMonth] = useState(
    String(new Date().getMonth() + 1).padStart(2, "0")
  );
  const [exportYear, setExportYear] = useState(String(new Date().getFullYear()));

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [filterCategoryId, setFilterCategoryId] = useState("");
  const [search, setSearch] = useState("");

  const isLightTheme = () => {
    if (preferences.theme === "light") return true;
    if (preferences.theme === "system") {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    }
    return false;
  };
  const light = isLightTheme();

  const fetchReports = useCallback(async () => {
    try {
      const params = { limit: 200 };
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (filterCategoryId) params.categoryId = filterCategoryId;
      if (search.trim()) params.search = search.trim();

      const response = await api.get("/api/reports", { params });
      setReports(response.data);
    } catch (err) {
      console.error("Erro ao buscar relatórios:", err.response?.data || err.message);
    }
  }, [startDate, endDate, filterCategoryId, search]);

  useEffect(() => {
    fetchReports();
    const interval = setInterval(fetchReports, 10000);
    return () => clearInterval(interval);
  }, [fetchReports]);

  const handleSaveLogCategory = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/api/reports/${editingLog.id}/category`, {
        category_id: selectedCategoryId ? Number.parseInt(selectedCategoryId, 10) : null
      });
      setEditingLog(null);
      setSelectedCategoryId("");
      await fetchReports();
      toast.success("Categoria do relatório atualizada!");
    } catch (err) {
      toast.error(err.response?.data?.error || "Erro ao salvar categoria do log");
    }
  };

  const handleExportXLS = async () => {
    try {
      const response = await api.get(
        `/api/reports/export/xls?month=${exportMonth}&year=${exportYear}`,
        { responseType: "blob" }
      );
      const url = window.URL.createObjectURL(
        new Blob([response.data], { type: "text/csv;charset=utf-8;" })
      );
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `relatorio_rustdesk_${exportMonth}_${exportYear}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Relatório exportado com sucesso!");
    } catch (err) {
      toast.error(err.response?.data?.error || "Erro ao exportar relatório");
    }
  };

  const hasActiveFilters = Boolean(startDate || endDate || filterCategoryId || search);

  return (
    <div className="space-y-6">
      <div
        className={`rounded-2xl bg-background-secondary border border-border p-4 transition-all duration-300 ${
          light ? "shadow-light-box" : ""
        }`}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs text-text-secondary mb-1">Buscar</label>
            <div className="relative">
              <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ID, apelido ou usuário..."
                className="w-full pl-9 pr-3 py-2 bg-surface border border-border rounded-xl text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-text-secondary mb-1">Data Inicial</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 bg-surface border border-border rounded-xl text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>

          <div>
            <label className="block text-xs text-text-secondary mb-1">Data Final</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 bg-surface border border-border rounded-xl text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>

          <div>
            <label className="block text-xs text-text-secondary mb-1">Tipo de Serviço</label>
            <select
              value={filterCategoryId}
              onChange={(e) => setFilterCategoryId(e.target.value)}
              className="w-full px-3 py-2 bg-surface border border-border rounded-xl text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="">Todos</option>
              {serviceCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <button
              type="button"
              disabled={!hasActiveFilters}
              onClick={() => {
                setStartDate("");
                setEndDate("");
                setFilterCategoryId("");
                setSearch("");
              }}
              className="w-full py-2 px-4 bg-surface hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed text-text-secondary rounded-xl text-sm font-medium transition-all border border-border"
            >
              Limpar Filtros
            </button>
          </div>
        </div>
      </div>

      <ReportsTable
        reports={reports}
        serviceCategories={serviceCategories}
        onClassifyLog={(log) => {
          setEditingLog(log);
          setSelectedCategoryId(log.category_id || "");
        }}
        exportMonth={exportMonth}
        setExportMonth={setExportMonth}
        exportYear={exportYear}
        setExportYear={setExportYear}
        onExportXLS={handleExportXLS}
      />

      <Modal
        isOpen={!!editingLog}
        onClose={() => setEditingLog(null)}
        title="Classificar Log"
      >
        <form onSubmit={handleSaveLogCategory} className="space-y-4">
          <div>
            <label className="block text-sm text-text-secondary mb-2">Tipo de Serviço</label>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="">Não classificado</option>
              {serviceCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => setEditingLog(null)}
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
    </div>
  );
};

export default ReportsPage;
