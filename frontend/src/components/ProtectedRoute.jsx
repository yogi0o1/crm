import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();

  if (loading || user === null) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background" data-testid="auth-loading">
        <div className="overline">Loading…</div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="p-12">
        <h1 className="text-2xl font-display font-semibold">403 — Forbidden</h1>
        <p className="text-muted-foreground mt-2">You do not have access to this page.</p>
      </div>
    );
  }
  return children;
}
