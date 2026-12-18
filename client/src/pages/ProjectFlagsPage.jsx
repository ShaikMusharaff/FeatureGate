import { useNavigate, useOutletContext } from "react-router-dom";
import FeatureFlagDashboard from "../components/flags/FeatureFlagDashboard.jsx";

export default function ProjectFlagsPage() {
  const { project, selectedEnvironment, selectedEnvironmentKey } = useOutletContext();
  const navigate = useNavigate();

  function handleViewHistory(flag) {
    const query = new URLSearchParams();
    if (selectedEnvironmentKey) query.set("environment", selectedEnvironmentKey);
    query.set("resourceId", String(flag._id));
    navigate(`/projects/${project._id}/audit-logs?${query.toString()}`);
  }

  return (
    <FeatureFlagDashboard
      projectId={project._id}
      environment={selectedEnvironment}
      onViewHistory={handleViewHistory}
    />
  );
}
