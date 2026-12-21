import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";

/** The open Alert Dialog, once it has appeared. */
export const findConfirmDialog = () => screen.findByRole("alertdialog");

/** Presses a button of the open Alert Dialog, as a user does. */
export async function pressInDialog(name: string) {
  const dialog = await findConfirmDialog();
  await act(async () => {
    fireEvent.click(within(dialog).getByRole("button", { name }));
  });
}

/** Presses Escape in the open Alert Dialog and waits for it to close. */
export async function escapeDialog() {
  const dialog = await findConfirmDialog();
  await act(async () => {
    fireEvent.keyDown(dialog, { key: "Escape" });
  });
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
}
