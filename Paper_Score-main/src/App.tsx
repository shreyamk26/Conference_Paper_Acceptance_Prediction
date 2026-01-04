/**
 * Main Application Component
 * Configures routing and context providers
 */

import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { SubmissionProvider } from "./contexts/SubmissionContext";
import Header from "./components/Header/Header";
import Dashboard from "./pages/Dashboard/Dashboard";
import Upload from "./pages/Upload/Upload";
import Analytics from "./pages/Analytics/Analytics";
import Settings from "./pages/Settings/Settings";
import AuthForm from "./components/AuthForm/AuthForm";
import LoadingSpinner from "./components/common/LoadingSpinner";

/**
 * Protected Route Component
 * Requires authentication to access routes
 * Redirects to login page if user is not authenticated
 */
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
          background: "#FFFFFF",
        }}
      >
        <LoadingSpinner size="large" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

/**
 * Main App Layout Component
 * Wraps all pages with header navigation
 */
const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "#FFFFFF",
      }}
    >
      <Header user={user} onLogout={logout} />
      <main
        style={{
          flex: 1,
          paddingTop: "64px", // Account for fixed header
          background: "#F5F5F5",
        }}
      >
        <Routes>
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/upload"
            element={
              <ProtectedRoute>
                <Upload />
              </ProtectedRoute>
            }
          />
          {/* Support both /analytics (will pick first submission) and /analytics/:id */}
          <Route
            path="/analytics"
            element={
              <ProtectedRoute>
                <Analytics />
              </ProtectedRoute>
            }
          />
          <Route
            path="/analytics/:id"
            element={
              <ProtectedRoute>
                <Analytics />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <Settings />
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
};

/**
 * Root App Component
 * Sets up all providers and routing
 */
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SubmissionProvider>
          <Routes>
            <Route path="/login" element={<AuthForm />} />
            <Route path="/*" element={<AppLayout />} />
          </Routes>
        </SubmissionProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
