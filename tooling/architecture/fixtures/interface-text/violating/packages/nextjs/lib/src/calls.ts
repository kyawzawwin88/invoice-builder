export function report(ui: Ui, failed: boolean) {
  ui.setError("Upload failed");
  setFormMessage(failed ? "Saved" : null);
  setSaveStatus("Still working");
  toast("Draft saved");
  ui.toast.success("Copied");
  notify("success", "Invoice sent");
  showToast({ tone: "error", text: "Try again" });
}
