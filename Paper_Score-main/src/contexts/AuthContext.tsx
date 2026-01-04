/**
 * Authentication Context
 * Manages user authentication state and operations
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
} from "react";
import { User, LoginCredentials, RegisterCredentials } from "../types/api";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  register: (credentials: RegisterCredentials) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Use environment variable for API URL with fallback
  const API_BASE_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";
  const NODE_ENV = import.meta.env.MODE || "development";

  // Configure request defaults
  const DEFAULT_TIMEOUT = 10000; // 10 seconds
  const MAX_RETRIES = 3;

  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const storedToken = localStorage.getItem("token");
        const storedUser = localStorage.getItem("user");

        if (storedToken && storedUser) {
          setUser(JSON.parse(storedUser));
        }
      } catch (error) {
        console.error("Auth initialization failed:", error);
        localStorage.removeItem("token");
        localStorage.removeItem("user");
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // Ensure refresh runs on mount if a token exists and set up visibility handler
  useEffect(() => {
    let isMounted = true;

    const startRefreshIfNeeded = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;

      // If an interval is already present (in this window), don't create a second one
      if ((window as any).__authRefreshInterval) return;

      // Call the same refresh routine used in login: emulate a light-weight refresh
      try {
        const response = await fetchWithTimeout(
          `${API_BASE_URL}/auth/refresh`,
          {
            method: "POST",
            credentials: "include",
          }
        );

        if (response.ok) {
          const { token: newToken } = await response.json();
          localStorage.setItem("token", newToken);
        }
      } catch (err) {
        // ignore errors here; the login path will handle more robust retries
        console.debug("Initial background refresh failed:", err);
      }
      // set a simple interval to ensure subsequent refreshes (same period as login)
      const intervalMs = 4 * 60 * 1000;
      (window as any).__authRefreshInterval = setInterval(async () => {
        try {
          const resp = await fetchWithTimeout(`${API_BASE_URL}/auth/refresh`, {
            method: "POST",
            credentials: "include",
          });
          if (resp.ok) {
            const { token: nt } = await resp.json();
            localStorage.setItem("token", nt);
          }
        } catch (e) {
          console.debug("Periodic refresh failed:", e);
        }
      }, intervalMs);
    };

    startRefreshIfNeeded();

    // When tab becomes visible, attempt immediate refresh to extend session
    const onVisibility = async () => {
      if (document.visibilityState === "visible") {
        try {
          const resp = await fetchWithTimeout(`${API_BASE_URL}/auth/refresh`, {
            method: "POST",
            credentials: "include",
          });
          if (resp.ok) {
            const { token: nt } = await resp.json();
            localStorage.setItem("token", nt);
          }
        } catch (err) {
          console.debug("Visibility-triggered refresh failed:", err);
        }
      }
    };

    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      isMounted = false;
      document.removeEventListener("visibilitychange", onVisibility);
      const id = (window as any).__authRefreshInterval;
      if (id) {
        clearInterval(id);
        (window as any).__authRefreshInterval = undefined;
      }
    };
  }, []);

  // Network request with timeout and retry
  const fetchWithTimeout = async (
    url: string,
    options: RequestInit,
    timeout = 5000
  ) => {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      clearTimeout(id);
      return response;
    } catch (error) {
      clearTimeout(id);
      throw error;
    }
  };

  // Retry mechanism for failed requests
  const fetchWithRetry = async (
    url: string,
    options: RequestInit,
    retries = 3
  ) => {
    for (let i = 0; i < retries; i++) {
      try {
        return await fetchWithTimeout(url, options);
      } catch (error) {
        if (i === retries - 1) throw error;
        if (error.name === "AbortError") throw error;
        await new Promise((resolve) =>
          setTimeout(resolve, 1000 * Math.pow(2, i))
        ); // Exponential backoff
      }
    }
  };

  const login = async (credentials: LoginCredentials) => {
    try {
      const response = await fetchWithRetry(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(credentials),
        credentials: "include", // Important for refresh token cookie
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || "Login failed");
      }

      const data = await response.json();

      const transformedUser: User = {
        id: data.user.id.toString(),
        email: data.user.email,
        name: data.user.name,
        createdAt: data.user.created_at,
      };

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(transformedUser));
      setUser(transformedUser);

      // Set up token refresh: use a ref-managed interval so we can clear it reliably
      // Start an immediate refresh, then set a recurring interval.
      const refreshAndStore = async (attempt = 0) => {
        try {
          const response = await fetchWithTimeout(
            `${API_BASE_URL}/auth/refresh`,
            {
              method: "POST",
              credentials: "include",
            }
          );

          if (response.ok) {
            const { token } = await response.json();
            localStorage.setItem("token", token);
            // reset backoff attempts on success
            return true;
          }

          // non-OK response: treat as failure
          return false;
        } catch (error) {
          // network / timeout etc.
          console.error("Token refresh attempt failed:", error);
          return false;
        }
      };

      // perform immediate refresh on login
      await refreshAndStore();

      const intervalMs = 4 * 60 * 1000; // 4 minutes
      const intervalId = setInterval(async () => {
        const ok = await refreshAndStore();
        if (!ok) {
          // on failure, we'll attempt a small number of expedited retries with exponential backoff
          let backoff = 1000; // 1s
          let success = false;
          for (let i = 0; i < 3; i++) {
            await new Promise((r) => setTimeout(r, backoff));
            success = await refreshAndStore();
            if (success) break;
            backoff *= 2;
          }

          if (!success) {
            // if still failing after retries, clear interval and logout
            clearInterval(intervalId);
            await logout();
          }
        }
      }, intervalMs);

      // Save interval id into a ref so we can clear on logout or unmount
      // (we don't persist it to localStorage anymore)
      (window as any).__authRefreshInterval = intervalId;
    } catch (error) {
      console.error("Login failed:", error);
      if (error.name === "AbortError") {
        throw new Error("Login request timed out. Please try again.");
      }
      throw error;
    }
  };

  const register = async (credentials: RegisterCredentials) => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(credentials),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || "Registration failed");
      }

      const data = await response.json();

      const transformedUser: User = {
        id: data.user.id.toString(),
        email: data.user.email,
        name: data.user.name,
        createdAt: data.user.created_at,
      };

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(transformedUser));
      setUser(transformedUser);
    } catch (error) {
      console.error("Registration failed:", error);
      throw error;
    }
  };

  const logout = async () => {
    // Clear any in-memory refresh interval and remove tokens
    try {
      const id = (window as any).__authRefreshInterval;
      if (id) {
        clearInterval(id);
        (window as any).__authRefreshInterval = undefined;
      }
    } catch (e) {
      console.debug("Error clearing auth interval on logout:", e);
    }

    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  };

  const updateUser = (updatedUser: User) => {
    setUser(updatedUser);
    localStorage.setItem("user", JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};
