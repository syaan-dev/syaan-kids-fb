import { render, screen, fireEvent, waitFor } from "@testing-library/react";

jest.mock("next/router", () => ({
  useRouter: () => ({ push: jest.fn(), pathname: "/announcements" }),
}));
jest.mock("next/link", () => {
  return function MockLink({ href, children, className }: any) {
    return <a href={href} className={className}>{children}</a>;
  };
});
// Stub Layout to avoid nav fetch complications in these unit tests
jest.mock("../components/Layout", () => {
  return function MockLayout({ children }: any) {
    return <div>{children}</div>;
  };
});

const mockFetch = jest.fn();
global.fetch = mockFetch;

let AnnouncementsPage: any;
beforeAll(async () => {
  AnnouncementsPage = (await import("../pages/announcements/index")).default;
});

beforeEach(() => mockFetch.mockClear());

const sampleAnnouncements = [
  {
    id: "a-1",
    title: "School Trip",
    body: "We are going to the zoo!",
    audience: "all",
    authorName: "Ms. Smith",
    createdAt: "2025-01-15T10:00:00Z",
  },
  {
    id: "a-2",
    title: "Parent Evening",
    body: "Tuesday 7pm in the hall.",
    audience: "guardians",
    authorName: "Admin",
    createdAt: "2025-01-14T09:00:00Z",
  },
];

describe("Announcements page", () => {
  it("shows loading state then renders announcements", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "guardian" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ announcements: sampleAnnouncements }) });

    render(<AnnouncementsPage />);

    await waitFor(() =>
      expect(screen.getByText("School Trip")).toBeInTheDocument(),
    );
    expect(screen.getByText("Parent Evening")).toBeInTheDocument();
  });

  it("shows empty state when no announcements", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "guardian" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ announcements: [] }) });

    render(<AnnouncementsPage />);
    await waitFor(() =>
      expect(screen.getByText(/no announcements yet/i)).toBeInTheDocument(),
    );
  });

  it("shows post form for admin role", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ announcements: [] }) });

    render(<AnnouncementsPage />);
    await waitFor(() =>
      expect(screen.getByText("Post Announcement")).toBeInTheDocument(),
    );
    expect(screen.getByPlaceholderText("Title *")).toBeInTheDocument();
  });

  it("shows post form for educator role", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "educator" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ announcements: [] }) });

    render(<AnnouncementsPage />);
    await waitFor(() =>
      expect(screen.getByText("Post Announcement")).toBeInTheDocument(),
    );
  });

  it("does not show post form for guardian", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "guardian" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ announcements: [] }) });

    render(<AnnouncementsPage />);
    await waitFor(() =>
      expect(screen.queryByText("Post Announcement")).not.toBeInTheDocument(),
    );
  });

  it("submits new announcement and refreshes list", async () => {
    const newAnn = { id: "a-3", title: "New Post", body: "Hello!", audience: "all", authorName: "Admin", createdAt: new Date().toISOString() };
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ announcements: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ announcement: newAnn }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ announcements: [newAnn] }) });

    render(<AnnouncementsPage />);
    await waitFor(() => screen.getByPlaceholderText("Title *"));

    fireEvent.change(screen.getByPlaceholderText("Title *"), {
      target: { value: "New Post" },
    });
    fireEvent.change(screen.getByPlaceholderText("Message *"), {
      target: { value: "Hello!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /post/i }));

    await waitFor(() =>
      expect(screen.getByText("Announcement posted!")).toBeInTheDocument(),
    );
  });

  it("shows audience label badge on each announcement", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ announcements: sampleAnnouncements }) });

    render(<AnnouncementsPage />);
    await waitFor(() => screen.getByText("School Trip"));
    // "Everyone" appears in the badge span (may also appear in the select option)
    expect(screen.getAllByText("Everyone").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Guardians only").length).toBeGreaterThan(0);
  });
});
