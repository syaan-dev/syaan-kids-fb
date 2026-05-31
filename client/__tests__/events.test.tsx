import { render, screen, fireEvent, waitFor } from "@testing-library/react";

jest.mock("next/router", () => ({
  useRouter: () => ({ push: jest.fn(), pathname: "/events" }),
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

let EventsPage: any;
beforeAll(async () => {
  EventsPage = (await import("../pages/events/index")).default;
});
beforeEach(() => mockFetch.mockClear());

const sampleEvents = [
  {
    id: "evt-1",
    title: "Sports Day",
    description: "Annual sports event",
    startDate: "2025-06-01T00:00:00Z",
    endDate: "2025-06-01T00:00:00Z",
    className: "Sunshine",
    createdByName: "Admin",
  },
  {
    id: "evt-2",
    title: "Nativity Play",
    description: "",
    startDate: "2025-12-10T00:00:00Z",
    endDate: "2025-12-10T00:00:00Z",
    className: null,
    createdByName: "Ms. Smith",
  },
];

describe("Events page", () => {
  it("renders event list for educator", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "educator" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ events: sampleEvents }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: [] }) });

    render(<EventsPage />);
    await waitFor(() => expect(screen.getByText("Sports Day")).toBeInTheDocument());
    expect(screen.getByText("Nativity Play")).toBeInTheDocument();
  });

  it("shows empty state when no events", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "educator" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ events: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: [] }) });

    render(<EventsPage />);
    await waitFor(() => expect(screen.getByText(/no upcoming events/i)).toBeInTheDocument());
  });

  it("shows new event button for admin", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ events: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: [] }) });

    render(<EventsPage />);
    await waitFor(() => expect(screen.getByText("+ New Event")).toBeInTheDocument());
  });

  it("shows new event button for educator", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "educator" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ events: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: [] }) });

    render(<EventsPage />);
    await waitFor(() => expect(screen.getByText("+ New Event")).toBeInTheDocument());
  });

  it("hides new event button for guardian", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "guardian" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ events: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: [] }) });

    render(<EventsPage />);
    await waitFor(() => expect(screen.queryByText("+ New Event")).not.toBeInTheDocument());
  });

  it("opens create form when New Event clicked", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ events: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: [{ id: "cls-1", name: "Sunshine" }] }) });

    render(<EventsPage />);
    await waitFor(() => screen.getByText("+ New Event"));
    fireEvent.click(screen.getByText("+ New Event"));
    expect(screen.getByText("Create Event")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Title")).toBeInTheDocument();
  });

  it("submits new event and refreshes list", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ events: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: "evt-new", title: "Sports Day" }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ events: [sampleEvents[0]] }) });

    render(<EventsPage />);
    await waitFor(() => screen.getByText("+ New Event"));
    fireEvent.click(screen.getByText("+ New Event"));

    fireEvent.change(screen.getByPlaceholderText("Title"), { target: { value: "Sports Day" } });
    fireEvent.change(screen.getAllByDisplayValue("")[0], { target: { value: "2025-06-01" } });
    fireEvent.click(screen.getByRole("button", { name: /^create$/i }));

    await waitFor(() => expect(screen.getByText("Sports Day")).toBeInTheDocument());
  });
});
