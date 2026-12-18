import { useOutletContext } from "react-router-dom";
import EvaluationPlayground from "../components/evaluation/EvaluationPlayground.jsx";

export default function ProjectPlaygroundPage() {
  const { project, environments, selectedEnvironment } = useOutletContext();

  return (
    <div className="space-y-8">
      <EvaluationPlayground
        key={`${project._id}-${selectedEnvironment._id}`}
        projectId={project._id}
        environment={selectedEnvironment}
        environments={environments}
      />
    </div>
  );
}
