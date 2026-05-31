import { render, screen, waitFor } from "@testing-library/react";

jest.mock("next/router", () => ({
  useRouter: () => ({ push: jest.fn(), pathname: "/calendar" }),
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

let CalendarPage: any;
beforeAll(async () => {
  CalendarPage = (await import("../pages/calendar/index")).default;
});
beforeEach(() => mockFetch.mockClear());

const sampleEvents = [
  {
    id: "evt-1",
    title: "Sports Day",
    startDate: "2025-06-15T00:00:00Z",
    endDate: "2025-06-15T00:00:00Z",
    className: "Sunshine",
  },
];
const sampleHolidays = [
  {
    id: "hol-1",
    title: "Summer Break",
    startDate: "2025-07-01T00:00:00Z",
    endDate: "2025-08-31T00:00:00Z",
    type: "holiday",
  },
];

describe("Calendar page", () => {
  function setupFetches(events = sampleEvents, holidays = sampleHolidays, attendance: any[] = []) {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ events }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ holidays }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ attendance }) });
  }

  it("renders month/year header", async () => {
    setupFetches();
    render(<CalendarPage />);
    // Should show a month name and year somewhere
    const now = new Date();
    const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    await waitFor(() =>
      expect(screen.getByText(new RegExp(`${months[now.getMonth()]}.*${now.getFullYear()}`))).toBeInTheDocument(),
    );
  });

  it("shows day headers (Sun–Sat)", async () => {
    setupFetches();
    render(<CalendarPage />);
    await waitFor(() => expect(screen.getByText("Sun")).toBeInTheDocument());
    expect(screen.getByText("Mon")).toBeInTheDocument();
    expect(screen.getByText("Sat")).toBeInTheDocument();
  });

  it("renders Upcoming Events section", async () => {
    setupFetches();
    render(<CalendarPage />);
    await waitFor(() => expect(screen.getByText("Upcoming Events")).toBeInTheDocument());
  });

  it("renders Holidays & Closures section", async () => {
    setupFetches();
    render(<CalendarPage />);
    await waitFor(() => expect(screen.getByText("Holidays & Closures")).toBeInTheDocument());
  });

  it("shows events in upcoming list", async () => {
    setupFetches(sampleEvents, []);
    render(<CalendarPage />);
    await waitFor(() => expect(screen.getByText("Sports Day")).toBeInTheDocument());
  });

  it("shows holidays in holiday list", async () => {
    setupFetches([], sampleHolidays);
    render(<CalendarPage />);
    await waitFor(() => expect(screen.getByText("Summer Break")).toBeInTheDocument());
  });

  it("shows no-events placeholder when empty", async () => {
    setupFetches([], []);
    render(<CalendarPage />);
    await waitFor(() => expect(screen.getByText("No events this month.")).toBeInTheDocument());
  });

  it("shows no-holidays placeholder when empty", async () => {
    setupFetches([], []);
    render(<CalendarPage />);
    await waitFor(() => expect(screen.getByText("No holidays this year.")).toBeInTheDocument());
  });
});
