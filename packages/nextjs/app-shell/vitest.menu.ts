import { act, fireEvent, screen } from "@testing-library/react";

/** Opens the menu of a `GlassMenu` button and chooses an item, as a user does. */
export async function chooseMenuItem(trigger: HTMLElement, item: string) {
  await act(async () => {
    trigger.focus();
    fireEvent.click(trigger);
  });
  const option = await screen.findByRole("menuitem", { name: item });
  await act(async () => {
    fireEvent.click(option);
  });
}
