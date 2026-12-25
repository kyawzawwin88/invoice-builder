import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { AppSelection } from "./app-picker";
import { AppShell } from "./app-shell";
import { useConfirm } from "./confirm-dialog";
import { GlassDrawer } from "./glass-drawer";
import { GlassDropzone } from "./glass-dropzone";
import { LocaleProvider } from "./i18n/client";
import type { Language } from "./i18n/language";
import type { Term } from "./i18n/terms";
import { ListTable } from "./list-table";
import { RemovedToast } from "./removable-item";
import { SideNav } from "./side-nav";
import { SortableHeader } from "./sortable-header";
import { ThemeToggle } from "./theme-toggle";

vi.mock("next/navigation", () => ({ usePathname: () => "/customers/new" }));

const signOut = async () => undefined;

function renderIn(language: Language, term: Term, ui: ReactNode) {
  return render(
    <LocaleProvider language={language} term={term}>
      {ui}
    </LocaleProvider>,
  );
}

const links = () => within(screen.getByRole("navigation", { name: /Workspace|လုပ်ငန်းခွင်/ })).getAllByRole("link");

describe("the app's term", () => {
  it.each([
    ["client", "Client", "Clients"],
    ["customer", "Customer", "Customers"],
  ] as const)("names a %s app's side menu and breadcrumb", (term, one, many) => {
    renderIn("en", term, <AppShell appId="freelancers" sideNav={<SideNav signOut={signOut} />}>x</AppShell>);
    expect(links().map((link) => link.textContent)).toEqual([one, "Invoice"]);
    expect(links()[0].getAttribute("href")).toBe("/customers");
    expect(screen.getByRole("navigation", { name: "Breadcrumb" }).textContent).toBe(`Dashboard${many}New`);
  });
});

describe("the shell in Burmese", () => {
  it("translates the navigation, breadcrumb, skip link, apps and theme", () => {
    renderIn("my", "client", <AppShell appId="freelancers" sideNav={<SideNav signOut={signOut} />}>x</AppShell>);
    expect(links().map((link) => link.textContent)).toEqual(["ကလိုင်းယင့်", "ငွေတောင်းခံလွှာ"]);
    expect(screen.getByRole("navigation", { name: "လမ်းကြောင်း" }).textContent).toContain("ကလိုင်းယင့်များ");
    expect(screen.getByRole("button", { name: "ထွက်ရန်" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "အဓိက အကြောင်းအရာသို့ ကျော်ရန်" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Invoice Builder အက်ပ်များ" }).textContent).toContain("အသေးစား လုပ်ငန်းများ");
    expect(screen.getByRole("group", { name: "အသွင်အပြင်" }).textContent).toBe("စနစ်အတိုင်းအလင်းအမှောင်");
  });

  it("translates the app picker and the theme choice", () => {
    renderIn("my", "client", <><AppSelection action={signOut} /><ThemeToggle /></>);
    expect(screen.getByRole("heading", { name: "သင့်အက်ပ်ကို ရွေးပါ" })).toBeTruthy();
    expect(screen.getByText("ငွေကြေးမျိုးစုံဖြင့် ငွေတောင်းခံခြင်း")).toBeTruthy();
  });

  it("translates list headings and the drop zone", () => {
    renderIn("my", "client", (
      <>
        <ListTable title="T" actions={<span />}>
          <table><thead><tr><SortableHeader label="L" href="?" direction="desc" /></tr></thead></table>
        </ListTable>
        <GlassDropzone name="f" label="F" accept={{}} maxSize={1} messages={{ "file-invalid-type": "a", "file-too-large": "b", "too-many-files": "c" }} />
      </>
    ));
    expect(screen.getByRole("toolbar", { name: "T လုပ်ဆောင်ချက်များ" })).toBeTruthy();
    expect(screen.getByRole("link").textContent).toContain(", ကြီးစဉ်ငယ်လိုက်");
    expect(screen.getByText("ဖိုင် မရွေးရသေးပါ")).toBeTruthy();
  });

  it("translates the drawer, the confirmation and the toast", async () => {
    function Ask() {
      const { confirm, dialog } = useConfirm();
      return <><button onClick={() => confirm({ title: "Q", confirmLabel: "OK" }, () => undefined)}>ask</button>{dialog}</>;
    }
    const drawer = renderIn("my", "client", <GlassDrawer open onClose={() => undefined} title="D">x</GlassDrawer>);
    expect(screen.getByRole("button", { name: "ပိတ်ရန်" })).toBeTruthy();
    drawer.unmount();
    renderIn("my", "client", <><Ask /><RemovedToast name="VIP" onDone={() => undefined} /></>);
    expect(screen.getByRole("status").textContent).toBe("VIP ကို ဖယ်ရှားပြီးပါပြီ။");
    fireEvent.click(screen.getByRole("button", { name: "ask" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "မလုပ်တော့ပါ" })).toBeTruthy());
  });
});
