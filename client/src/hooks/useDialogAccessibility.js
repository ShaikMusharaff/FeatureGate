import { useEffect, useRef } from "react";

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Manage Escape closing, focus trapping, and focus restoration for modal dialogs.
 */
export function useDialogAccessibility({
  open = true,
  disabled = false,
  onClose,
  dialogRef,
  initialFocusRef,
}) {
  const onCloseRef = useRef(onClose);
  const disabledRef = useRef(disabled);

  useEffect(() => {
    onCloseRef.current = onClose;
    disabledRef.current = disabled;
  }, [onClose, disabled]);

  useEffect(() => {
    if (!open) return undefined;

    const previousFocus = document.activeElement;
    if (initialFocusRef?.current) {
      initialFocusRef.current.focus();
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        if (!disabledRef.current) {
          onCloseRef.current?.();
        }
        return;
      }

      if (event.key !== "Tab" || !dialogRef?.current) return;

      const focusables = Array.from(
        dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR),
      );
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previousFocus && typeof previousFocus.focus === "function") {
        previousFocus.focus();
      }
    };
  }, [open, dialogRef, initialFocusRef]);
}
