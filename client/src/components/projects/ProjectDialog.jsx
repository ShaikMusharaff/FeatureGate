import { useEffect, useState } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { extractApiError } from "../../lib/api.js";
import { createProject, deleteProject, updateProject } from "../../services/projectService.js";

function slugPreview(name) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "project-key";
}

export default function ProjectDialog({ mode, project, onClose, onSaved, onDeleted }) {
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [confirmationKey, setConfirmationKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape" && !submitting) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, submitting]);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="project-dialog-title" className="w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="project-dialog-title" className="text-xl font-semibold text-white">{title}</h2>
            <p className="mt-1 text-sm text-slate-400">
              {isDelete ? "This permanently removes the project, its environments, API keys, feature flags, and all audit history." : "Project keys are generated once and cannot be changed."}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={submitting} aria-label="Close dialog" className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-50">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div role="alert" className="flex gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {isDelete ? (
            <div>
              <p className="mb-3 text-sm text-slate-300">Type <code className="rounded bg-slate-950 px-1.5 py-1 font-mono text-rose-200">{project.key}</code> to confirm.</p>
              <label htmlFor="delete-project-key" className="block text-sm font-medium text-slate-200">Project key</label>
              <input id="delete-project-key" autoFocus value={confirmationKey} onChange={(event) => setConfirmationKey(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500" />
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="project-name" className="block text-sm font-medium text-slate-200">Project name</label>
                <input id="project-name" autoFocus required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500" />
              </div>
              <div>
                <label htmlFor="project-description" className="block text-sm font-medium text-slate-200">Description <span className="font-normal text-slate-500">(optional)</span></label>
                <textarea id="project-description" maxLength={500} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1.5 w-full resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500" />
              </div>
              {mode === "create" ? (
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-sm">
                  <p className="text-xs text-slate-500">Project key preview</p>
                  <code className="mt-1 block font-mono text-indigo-200">{slugPreview(name)}</code>
                  <p className="mt-2 text-xs text-slate-500">Development, Staging, and Production environments are created automatically.</p>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-sm">
                  <p className="text-xs text-slate-500">Immutable project key</p>
                  <code className="mt-1 block font-mono text-slate-300">{project.key}</code>
                </div>
              )}
            </>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
            <button type="button" onClick={onClose} disabled={submitting} className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50">Cancel</button>
            <button type="submit" disabled={submitting || (isDelete && confirmationKey !== project.key)} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${isDelete ? "bg-rose-500 text-white hover:bg-rose-400" : "bg-indigo-500 text-white hover:bg-indigo-400"}`}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? "Please wait..." : isDelete ? "Delete permanently" : mode === "edit" ? "Save changes" : "Create project"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
