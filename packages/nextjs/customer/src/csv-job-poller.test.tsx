import { act, render, screen } from "@testing-library/react";
import type { CsvJobView } from "./csv-job-service";
import { POLL_MS, isOpen, useCsvJob } from "./csv-job-poller";

const view = (status: CsvJobView["status"]): CsvJobView => ({ id: "j1", kind: "import", status });

function Probe({ status }: Readonly<{ status: (id: string) => Promise<CsvJobView | null> }>) {
  const result = useCsvJob("j1", status);
  return <p>{result === undefined ? "waiting" : result === null ? "missing" : result.status}</p>;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("isOpen", () => {
  it("is true until the job finishes or fails", () => {
    expect([undefined, view("queued"), view("applying")].every(isOpen)).toBe(true);
    expect([null, view("finished"), view("failed")].some(isOpen)).toBe(false);
  });
});

describe("useCsvJob", () => {
  it("polls until the job is done, then stops", async () => {
    const status = vi
      .fn<(id: string) => Promise<CsvJobView | null>>()
      .mockResolvedValueOnce(view("queued"))
      .mockResolvedValueOnce(view("applying"))
      .mockResolvedValue(view("finished"));
    render(<Probe status={status} />);
    await act(async () => {});
    expect(screen.getByText("queued")).toBeTruthy();
    await act(async () => vi.advanceTimersByTimeAsync(POLL_MS));
    expect(screen.getByText("applying")).toBeTruthy();
    await act(async () => vi.advanceTimersByTimeAsync(POLL_MS));
    expect(screen.getByText("finished")).toBeTruthy();
    await act(async () => vi.advanceTimersByTimeAsync(POLL_MS * 5));
    expect(status).toHaveBeenCalledTimes(3);
  });

  it("stops at once for a job that does not exist", async () => {
    const status = vi.fn(async () => null);
    render(<Probe status={status} />);
    await act(async () => vi.advanceTimersByTimeAsync(POLL_MS * 3));
    expect(screen.getByText("missing")).toBeTruthy();
    expect(status).toHaveBeenCalledTimes(1);
  });

  it("keeps polling after a request fails", async () => {
    const status = vi
      .fn<(id: string) => Promise<CsvJobView | null>>()
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValue(view("finished"));
    render(<Probe status={status} />);
    await act(async () => {});
    expect(screen.getByText("waiting")).toBeTruthy();
    await act(async () => vi.advanceTimersByTimeAsync(POLL_MS));
    expect(screen.getByText("finished")).toBeTruthy();
  });

  it("stops polling when the page goes away", async () => {
    const status = vi.fn(async () => view("queued"));
    const { unmount } = render(<Probe status={status} />);
    await act(async () => {});
    unmount();
    await act(async () => vi.advanceTimersByTimeAsync(POLL_MS * 5));
    expect(status).toHaveBeenCalledTimes(1);
  });

  it("ignores an answer that arrives after the page went away", async () => {
    let resolve: (value: CsvJobView) => void = () => {};
    const status = vi.fn(() => new Promise<CsvJobView>((r) => (resolve = r)));
    const { unmount } = render(<Probe status={status} />);
    unmount();
    await act(async () => resolve(view("queued")));
    await act(async () => vi.advanceTimersByTimeAsync(POLL_MS * 2));
    expect(status).toHaveBeenCalledTimes(1);
  });
});
