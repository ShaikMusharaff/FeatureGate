import { lazy, Suspense } from "react";
import { Loader2 } from "lucide-react";
import { Navigate, Route, Routes } from "react-router-dom";
import ErrorBoundary from "./components/common/ErrorBoundary.jsx";
import AppLayout from "./components/layout/AppLayout.jsx";
import PublicLayout from "./components/layout/PublicLayout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import PublicOnlyRoute from "./components/PublicOnlyRoute.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";

const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"));
const ProjectsPage = lazy(() => import("./pages/ProjectsPage.jsx"));
const ProjectLayout = lazy(() => import("./pages/ProjectLayout.jsx"));
const ProjectOverviewPage = lazy(() => import("./pages/ProjectOverviewPage.jsx"));
const ProjectFlagsPage = lazy(() => import("./pages/ProjectFlagsPage.jsx"));
const ProjectApiKeysPage = lazy(() => import("./pages/ProjectApiKeysPage.jsx"));
const ProjectPlaygroundPage = lazy(() => import("./pages/ProjectPlaygroundPage.jsx"));
const ProjectAuditLogsPage = lazy(() => import("./pages/ProjectAuditLogsPage.jsx"));
const ProjectSettingsPage = lazy(() => import("./pages/ProjectSettingsPage.jsx"));

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-500" aria-hidden="true" />
        Loading view...
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />

          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/:projectId" element={<ProjectLayout />}>
              <Route index element={<ProjectOverviewPage />} />
              <Route path="flags" element={<ProjectFlagsPage />} />
              <Route path="api-keys" element={<ProjectApiKeysPage />} />
              <Route path="playground" element={<ProjectPlaygroundPage />} />
              <Route path="audit-logs" element={<ProjectAuditLogsPage />} />
              <Route path="settings" element={<ProjectSettingsPage />} />
            </Route>
            <Route path="/workspace" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Route>

        <Route element={<PublicLayout />}>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
