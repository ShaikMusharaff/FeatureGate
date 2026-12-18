import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, ShieldAlert, Trash2 } from "lucide-react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { toast } from "sonner";
import CopyButton from "../components/common/CopyButton.jsx";
import PageHeader from "../components/common/PageHeader.jsx";
import ProjectDialog from "../components/projects/ProjectDialog.jsx";
import { extractApiError } from "../lib/api.js";
import { updateProject } from "../services/projectService.js";

export default function ProjectSettingsPage() {
  const { project, environments, reloadProject } = useOutletContext();
  const navigate = useNavigate();

  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  useEffect(() => {
    setName(project.name);
    setDescription(project.description ?? "");
    setError("");
  }, [project._id, project.name, project.description]);

  const hasChanges =
    name.trim() !== project.name ||
    description.trim() !== (project.description ?? "");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setError("Project name must be between 2 and 80 characters.");
      return;
    }
    if (trimmedDescription.length > 500) {
      setError("Description must be 500 characters or fewer.");
      return;
    }
    if (!hasChanges) {
      toast.info("No changes to save.");
      return;
    }

    setSaving(true);
    try {
      await updateProject(project._id, {
        name: trimmedName,
        description: trimmedDescription,
      });
      toast.success("Project settings updated.");
      await reloadProject();
    } catch (requestError) {
      const parsed = extractApiError(requestError, "Unable to update project.");
      setError(parsed.message);
      toast.error(parsed.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Settings"
        title="Project settings"
        description="Update project metadata, inspect immutable identifiers and default environments, or permanently delete this project."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            General details
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            The project key is immutable so SDK integrations and audit records stay consistent.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="settings-project-name"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Project name
              </label>
              <input
                id="settings-project-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="settings-project-key"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Immutable project key
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  id="settings-project-key"
                  type="text"
                  readOnly
                  value={project.key}
                  className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2.5 font-mono text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400"
                />
                <CopyButton value={project.key} label="Copy key" successMessage="Project key copied." />
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-project-description"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Description <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                id="settings-project-description"
                rows={3}
                maxLength={500}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                disabled={!hasChanges || saving}
                onClick={() => {
                  setName(project.name);
                  setDescription(project.description ?? "");
                  setError("");
                }}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={!hasChanges || saving}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {saving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </section>

        <aside className="h-fit rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Default environments
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Created automatically for every project.
          </p>
          <ul className="mt-4 space-y-2.5">
            {environments.map((environment) => (
              <li
                key={environment._id}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950/60"
              >
                <span className="inline-flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  {environment.name}
                </span>
                <code className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {environment.key}
                </code>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <section className="rounded-xl border border-rose-300 bg-rose-50/60 p-6 dark:border-rose-500/30 dark:bg-rose-500/5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <h2 className="text-base font-semibold">Danger zone</h2>
            </div>
            <p className="mt-1.5 text-sm leading-6 text-slate-700 dark:text-slate-300">
              Permanently deleting <strong>{project.name}</strong> removes the project, its{" "}
              {environments.length} environments, all feature flags, all API keys, and all
              project audit history in a single atomic transaction. This cannot be undone.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDeleteDialogOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-500"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete project
          </button>
        </div>
      </section>

      {deleteDialogOpen ? (
        <ProjectDialog
          mode="delete"
          project={project}
          onClose={() => setDeleteDialogOpen(false)}
          onSaved={reloadProject}
          onDeleted={async () => {
            navigate("/projects", { replace: true });
          }}
        />
      ) : null}
    </div>
  );
}
