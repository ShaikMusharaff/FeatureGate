import { useRef, useState } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { useDialogAccessibility } from "../../hooks/useDialogAccessibility.js";
import { extractApiError } from "../../lib/api.js";
import { createProject, deleteProject, updateProject } from "../../services/projectService.js";

function slugPreview(name) {
  return (
    name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "project-key"
  );
}

export default function ProjectDialog({ mode, project, onClose, onSaved, onDeleted }) {
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [confirmationKey, setConfirmationKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef(null);
  const initialFocusRef = useRef(null);

  useDialogAccessibility({
    open: true,
    disabled: submitting,
    onClose,
    dialogRef,
    initialFocusRef,
  });

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (mode !== "delete" && (name.trim().length < 2 || name.trim().length > 80)) {
      setError("Project name must be between 2 and 80 characters.");
      return;
    }
    if (description.trim().length > 500) {
      setError("Description must be 500 characters or fewer.");
      return;
    }
    if (mode === "delete" && confirmationKey !== project.key) {
      setError("Enter the project key exactly to confirm deletion.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "create") {
        await createProject({ name: name.trim(), description: description.trim() });
        toast.success("Project created with Development, Staging, and Production environments.");
        await onSaved();
      } else if (mode === "edit") {
        await updateProject(project._id, { name: name.trim(), description: description.trim() });
        toast.success("Project updated.");
        await onSaved();
      } else {
        await deleteProject(project._id);
        toast.success("Project, environments, and audit history deleted.");
        await onDeleted();
      }
      onClose();
    } catch (requestError) {
      const parsed = extractApiError(requestError, "The project request failed.");
      setError(parsed.message);
      toast.error(parsed.message);
    } finally {
      setSubmitting(false);
    }
  }

  const isDelete = mode === "delete";
  const title = mode === "create" ? "Create project" : mode === "edit" ? "Edit project" : "Delete project";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-dialog-title"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="project-dialog-title" className="text-xl font-semibold text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {isDelete
                ? "This permanently removes the project, its environments, API keys, feature flags, and all audit history."
                : "Project keys are generated once and cannot be changed."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close dialog"
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {error ? (
            <div
              role="alert"
              className="flex gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </div>
          ) : null}

          {isDelete ? (
            <div>
              <p className="mb-3 text-sm text-slate-700 dark:text-slate-300">
                Type{" "}
                <code className="rounded bg-slate-100 px-1.5 py-1 font-mono text-rose-700 dark:bg-slate-950 dark:text-rose-200">
                  {project.key}
                </code>{" "}
                to confirm.
              </p>
              <label htmlFor="delete-project-key" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                Project key
              </label>
              <input
                ref={initialFocusRef}
                id="delete-project-key"
                value={confirmationKey}
                onChange={(event) => setConfirmationKey(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="project-name" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Project name
                </label>
                <input
                  ref={initialFocusRef}
                  id="project-name"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="project-description" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Description <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <textarea
                  id="project-description"
                  maxLength={500}
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              {mode === "create" ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-800 dark:bg-slate-950/70">
                  <p className="text-xs text-slate-500">Project key preview</p>
                  <code className="mt-1 block font-mono text-indigo-700 dark:text-indigo-200">
                    {slugPreview(name)}
                  </code>
                  <p className="mt-2 text-xs text-slate-500">
                    Development, Staging, and Production environments are created automatically.
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-800 dark:bg-slate-950/70">
                  <p className="text-xs text-slate-500">Immutable project key</p>
                  <code className="mt-1 block font-mono text-slate-700 dark:text-slate-300">
                    {project.key}
                  </code>
                </div>
              )}
            </>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || (isDelete && confirmationKey !== project.key)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                isDelete ? "bg-rose-600 hover:bg-rose-500" : "bg-indigo-600 hover:bg-indigo-500"
              }`}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {submitting ? "Please wait..." : isDelete ? "Delete permanently" : mode === "edit" ? "Save changes" : "Create project"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
