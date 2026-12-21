// Some browsers fire "change" after every arrow key on a closed select.
// Let the reader browse or type a name without saving each intermediate item.
export function bindPickers(root: HTMLElement, signal: AbortSignal, choose: (select: HTMLSelectElement) => void) {
  let draft: { select: HTMLSelectElement; value: string } | undefined;
  const preview = document.createElement("p");
  preview.className = "preview";
  preview.setAttribute("role", "status");

  function cancel() {
    if (!draft) return;
    draft.select.value = draft.value;
    preview.remove();
    draft = undefined;
  }

  root.addEventListener("keydown", (event) => {
    const select = event.target;
    if (!(select instanceof HTMLSelectElement) || event.isComposing) return;
    if (draft && (event.key === "Escape" || event.key === "Enter")) {
      event.preventDefault();
      const changed = draft.value !== select.value;
      if (event.key === "Enter" && changed && select.value) {
        preview.remove();
        draft = undefined;
        choose(select);
      } else {
        cancel();
      }
      return;
    }
    if (event.altKey || event.key === " ") return cancel();
    if (draft || event.metaKey || event.ctrlKey) return;
    if (event.key.length === 1 || /^(Arrow(Up|Down|Left|Right)|Home|End|PageUp|PageDown)$/.test(event.key)) {
      draft = { select, value: select.value };
    }
  }, { signal });
  root.addEventListener("pointerdown", cancel, { signal });
  root.addEventListener("focusout", cancel, { signal });
  root.addEventListener("change", (event) => {
    const select = event.target;
    if (!(select instanceof HTMLSelectElement)) return;
    if (draft?.select === select) {
      if (!select.value || select.value === draft.value) return preview.remove();
      const name = select.selectedOptions[0].text;
      // Keep the original name next to its numbers until confirmation.
      select.closest(".controls, .row")!.after(preview);
      preview.textContent = draft.value ? `Durch ${name} ersetzen? Mit Enter bestätigen.` : `${name} hinzufügen? Mit Enter bestätigen.`;
    } else if (select.value) {
      choose(select);
    }
  }, { signal });

  return cancel;
}

// The next × moves under the pointer. Touch browsers can send two single
// clicks after a row is replaced. Keyboard activations have detail 0.
export function createRemovalGuard() {
  let last: { x: number; y: number; time: number } | undefined;
  return (event: Pick<MouseEvent, "detail" | "clientX" | "clientY" | "timeStamp">) => {
    if (!event.detail) return true;
    const { clientX: x, clientY: y, timeStamp: time } = event;
    if (event.detail > 1 || (last && time - last.time < 450 && Math.hypot(x - last.x, y - last.y) < 16)) {
      return false;
    }
    last = { x, y, time };
    return true;
  };
}
