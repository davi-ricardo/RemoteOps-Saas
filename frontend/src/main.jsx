import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import "./index.css";
import { ToastProvider } from "./contexts/ToastContext.jsx";
import { PreferencesProvider } from "./contexts/PreferencesContext.jsx";
import { NotificationsProvider } from "./contexts/NotificationsContext.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <PreferencesProvider>
          <NotificationsProvider>
            <App />
          </NotificationsProvider>
        </PreferencesProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>
);
