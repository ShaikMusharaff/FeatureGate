import { useOutletContext } from "react-router-dom";
import ApiKeysPanel from "../components/evaluation/ApiKeysPanel.jsx";
import IntegrationGuide from "../components/evaluation/IntegrationGuide.jsx";

export default function ProjectApiKeysPage() {
  const { project, selectedEnvironment } = useOutletContext();

  return (
    <div className="space-y-8">
      <ApiKeysPanel
        key={`${project._id}-${selectedEnvironment._id}`}
        projectId={project._id}
        environment={selectedEnvironment}
      />
      <IntegrationGuide />
    </div>
  );
}
