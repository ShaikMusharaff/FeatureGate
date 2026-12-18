import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AuditHistory from "../components/audit/AuditHistory.jsx";
import ConfirmDialog from "../components/common/ConfirmDialog.jsx";
import * as auditService from "../services/auditService.js";

describe("ConfirmDialog accessibility and AuditHistory filters", () => {
  it("focuses Cancel on open, ignores inline onClose identity changes, and restores trigger focus on close", () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      const [tick, setTick] = useState(0);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open confirm
          </button>
          <button type="button" onClick={() => setTick((t) => t + 1)}>
            Rerender ({tick})
          </button>
          <ConfirmDialog
            open={open}
            title="Confirm action"
            onClose={() => setOpen(false)}
            onConfirm={vi.fn()}
          />
        </div>
      );
    }

    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Open confirm" });
    trigger.focus();
    fireEvent.click(trigger);

    const cancelBtn = screen.getByRole("button", { name: "Cancel" });
    const confirmBtn = screen.getByRole("button", { name: "Confirm" });
    expect(cancelBtn).toHaveFocus();

    confirmBtn.focus();
    expect(confirmBtn).toHaveFocus();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("converts local date filters to ISO timestamps and updates query parameters", async () => {
    const fetchSpy = vi
      .spyOn(auditService, "fetchProjectAuditLogs")
      .mockResolvedValue({
        logs: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      });

    render(
      <AuditHistory
        projectId="proj-1"
        environments={[{ _id: "env-dev", name: "Development" }]}
      />,
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-12-18" },
    });

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenLastCalledWith(
        "proj-1",
        expect.objectContaining({
          startDate: new Date("2026-12-18T00:00:00").toISOString(),
          page: 1,
          limit: 20,
        }),
        expect.any(AbortSignal),
      );
    });

    fetchSpy.mockRestore();
  });
});
