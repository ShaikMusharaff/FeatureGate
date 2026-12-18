import { useOutletContext, useSearchParams } from "react-router-dom";
import AuditHistory from "../components/audit/AuditHistory.jsx";

export default function ProjectAuditLogsPage() {
  const { project, environments } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const resourceId = searchParams.get("resourceId") ?? "";

  function clearResourceFilter() {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("resourceId");
      return next;
    });
  }

  return (
    <AuditHistory
      key={`${project._id}-${resourceId}`}
      projectId={project._id}
      environments={environments}
      resourceId={resourceId}
      onClearResourceFilter={clearResourceFilter}
    />
  );
}
