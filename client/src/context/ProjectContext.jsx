import { createContext, useCallback, useContext, useMemo, useState } from "react";

const ProjectContext = createContext(null);

export function ProjectProvider({ children }) {
  const [activeProject, setActiveProjectState] = useState(null);

  const setActiveProject = useCallback((projectState) => {
    setActiveProjectState(projectState);
  }, []);

  const clearActiveProject = useCallback(() => {
    setActiveProjectState(null);
  }, []);

  const value = useMemo(
    () => ({
      activeProject,
      setActiveProject,
      clearActiveProject,
    }),
    [activeProject, setActiveProject, clearActiveProject],
  );

  return (
    <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
  );
}

export function useProjectContext() {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error("useProjectContext must be used within a ProjectProvider");
  }
  return context;
}
