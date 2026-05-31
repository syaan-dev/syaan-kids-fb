import { render, screen, waitFor } from "@testing-library/react";

jest.mock("next/router", () => ({
  useRouter: () => ({ push: jest.fn(), pathname: "/holidays" }),
}));
jest.mock("next/link", () => {
  return function MockLink({ href, children, className }: any) {
    return <a href={href} className={className}>{children}</a>;
  };
});
jest.mock("../components/Layout", () => {
  return function MockLayout({ children }: any) {
    return <div>{children}</div>;
  };
});

const mockFetch = jest.fn();
global.fetch = mockFetch;

let HolidaysPage: any;
beforeAll(async () => {
  HolidaysPage = (await import("../pages/holidays/index")).default;
});
beforeEach(() => mockFetch.mockClear());

const sampleHolidays = [
  { id: "hol-1", title: "Summer Break", startDate: "2025-07-01T00:00:00Z", endDate: "2025-08-31T00:00:00Z", type: "holiday" },
  { id: "hol-2", title: "Staff Training", startDate: "2025-09-01T00:00:00Z", endDate: "2025-09-01T00:00:00Z", type: "inset_day" },
  { id: "hol-3", title: "Emergency Closure", startDate: "2025-11-05T00:00:00Z", endDate: "2025-11-05T00:00:00Z", type: "closure" },
];

describe("Holidays page", () => {
  it("renders holiday list", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ holidays: sampleHolidays }) });

    render(<HolidaysPage />);
    await waitFor(() => expect(screen.getByText("Summer Break")).toBeInTheDocument());
    expect(screen.getByText("Staff Training")).toBeInTheDocument();
    expect(screen.getByText("Emergency Closure")).toBeInTheDocument();
  });

  it("shows empty state when no holidays", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ holidays: [] }) });

    render(<HolidaysPage />);
    await waitFor(() =>
      expect(screen.getByText(/no holidays or closures listed/i)).toBeInTheDocument(),
    );
  });

  it("shows Add Holiday button for admin", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ holidays: [] }) });

    render(<HolidaysPage />);
    await waitFor(() => expect(screen.getByText("+ Add Holiday")).toBeInTheDocument());
  });

  it("hides Add Holiday button for educator", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "educator" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ holidays: [] }) });

    render(<HolidaysPage />);
    await waitFor(() =>
      expect(screen.queryByText("+ Add Holiday")).not.toBeInTheDocument(),
    );
  });

  it("hides Add Holiday button for guardian", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "guardian" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ holidays: [] }) });

    render(<HolidaysPage />);
    await waitFor(() =>
      expect(screen.queryByText("+ Add Holiday")).not.toBeInTheDocument(),
    );
  });

  it("shows type badges on each holiday", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ holidays: sampleHolidays }) });

    render(<HolidaysPage />);
    await waitFor(() => screen.getByText("Summer Break"));
    expect(screen.getByText("holiday")).toBeInTheDocument();
    expect(screen.getByText("inset day")).toBeInTheDocument();
    expect(screen.getByText("closure")).toBeInTheDocument();
  });
});
