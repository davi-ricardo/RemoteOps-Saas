// Arquivo de configuração do cliente HTTP Axios
import axios from "axios";

// Usa mesma origem (via proxy /api do Nginx/Vite) ou VITE_API_URL se explicitamente definida
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || ""
});

// Interceptor de requisição: adiciona o token JWT automaticamente no header Authorization
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor de resposta: encerra sessão globalmente em caso de 401 fora do login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || "";
    const isLoginRequest = requestUrl.includes("/api/auth/login");

    if (status === 401 && !isLoginRequest) {
      localStorage.removeItem("token");
      localStorage.removeItem("currentUser");
      window.dispatchEvent(new Event("auth:unauthorized"));
    }

    return Promise.reject(error);
  }
);

export default api;
