import { fireEvent, screen, waitFor } from "@testing-library/react";
import { chooseOption, selectInput } from "@invoice-builder/nextjs-app-shell/vitest-select";
import type { ImportState } from "./actions";
import { map, setup } from "./import-form-support";

describe("ImportForm column mapping", () => {
  it("maps columns and starts the import with the mapping and the file text", async () => {
    const action = vi.fn(async (state: ImportState) => (state === undefined ? map : { step: "upload", error: "x" } as const));
    setup(action);
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(await screen.findByRole("heading", { name: "Map columns" })).toBeTruthy();
    expect(selectInput("Name").value).toBe("name");
    expect(screen.getByLabelText("Column 2")).toBeTruthy();
    await chooseOption("Column 2", "Tax ID");
    fireEvent.click(screen.getByRole("button", { name: "Import customers" }));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
    const sent = (action.mock.calls[1] as unknown as [unknown, FormData])[1];
    expect(sent.get("step")).toBe("import");
    expect(sent.get("csv")).toBe(map && "csv" in map ? map.csv : "");
    expect(sent.get("map-0")).toBe("name");
    expect(sent.get("map-1")).toBe("taxId");
  });

  it("shows a mapping error", async () => {
    setup(async () => ({ ...(map as object), error: "Map each customer field to one column only." }) as ImportState);
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect((await screen.findByRole("alert")).textContent).toContain("one column only");
  });
});
