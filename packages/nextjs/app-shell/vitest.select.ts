import { act, fireEvent, screen } from "@testing-library/react";

/** Test helpers for `GlassSelect`: a listbox opened from its trigger, with the value in a hidden input. */

const trigger = (label: string | RegExp) => screen.getByRole("combobox", { name: label });

/** The hidden input that submits the select's value. */
export function selectInput(label: string | RegExp) {
  return trigger(label).nextElementSibling as HTMLInputElement;
}

async function open(label: string | RegExp) {
  await act(async () => {
    fireEvent.keyDown(trigger(label), { key: "ArrowDown" });
  });
}

/** Opens the select and picks the option with this text, as a mouse user does. */
export async function chooseOption(label: string | RegExp, text: string) {
  await open(label);
  const option = screen.getByRole("option", { name: text });
  await act(async () => {
    fireEvent.pointerEnter(option);
    fireEvent.pointerMove(option);
    fireEvent.pointerDown(option, { pointerType: "mouse" });
    fireEvent.mouseUp(option);
    fireEvent.click(option, { detail: 1 });
  });
}

/** The option texts of a select, read by opening it and closing it again. */
export async function optionTexts(label: string | RegExp) {
  await open(label);
  const texts = screen.getAllByRole("option").map((option) => option.textContent);
  await act(async () => {
    fireEvent.keyDown(document.activeElement as Element, { key: "Escape" });
  });
  return texts;
}
