import { createContext, useContext, useState, useCallback, useMemo } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

const ToastContext = createContext();

const VARIANT_STYLES = {
  success: {
    container: "bg-background-secondary border-success/40 text-text",
    icon: "text-success",
    Icon: CheckCircle2
  },
  error: {
    container: "bg-background-secondary border-danger/40 text-text",
    icon: "text-danger",
    Icon: AlertCircle
  },
  info: {
    container: "bg-background-secondary border-primary/40 text-text",
    icon: "text-primary",
    Icon: Info
  }
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message, variant = "info", duration = 4000) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev, { id, message, variant }]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }

      return id;
    },
    [removeToast]
  );

  const toast = useMemo(
    () => ({
      success: (message, duration) => showToast(message, "success", duration),
      error: (message, duration) => showToast(message, "error", duration),
      info: (message, duration) => showToast(message, "info", duration)
    }),
    [showToast]
  );

  return (
    <ToastContext.Provider value={{ toast, showToast, removeToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-6 right-6 z-[60] flex flex-col gap-3 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map(({ id, message, variant }) => {
          const style = VARIANT_STYLES[variant] || VARIANT_STYLES.info;
          const IconComponent = style.Icon;
          return (
            <div
              key={id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl border shadow-xl backdrop-blur-md transition-all ${style.container}`}
            >
              <IconComponent className={`w-5 h-5 mt-0.5 shrink-0 ${style.icon}`} />
              <p className="text-sm flex-1 leading-snug">{message}</p>
              <button
                type="button"
                onClick={() => removeToast(id)}
                aria-label="Fechar notificação"
                className="text-text-muted hover:text-text transition-colors p-0.5 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
};
