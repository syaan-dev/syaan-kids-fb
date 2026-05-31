import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Layout from "../components/Layout";

// Mock next/router
const mockPush = jest.fn();
jest.mock("next/router", () => ({
  useRouter: () => ({
    pathname: "/dashboard",
    push: mockPush,
  }),
}));

// Mock next/link
jest.mock("next/link", () => {
  return function MockLink({ href, children, className }: any) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  };
});

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

function mockUserFetch(role: string) {
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => ({
      user: { id: "u-1", name: "Test User", email: "test@example.com", role },
    }),
  });
}

beforeEach(() => {
  mockFetch.mockClear();
  mockPush.mockClear();
});

describe("Layout — navigation visibility", () => {
  it("shows Dashboard for all roles", async () => {
    mockUserFetch("admin");
    render(<Layout>content</Layout>);
    await waitFor(() =>
      expect(screen.getByText("Dashboard")).toBeInTheDocument(),
    );
  });

  it("shows admin-only items for admin role", async () => {
    mockUserFetch("admin");
    render(<Layout>content</Layout>);
    await waitFor(() =>
      expect(screen.getByText("Admin")).toBeInTheDocument(),
    );
    expect(screen.getByText("Classes")).toBeInTheDocument();
    expect(screen.getByText("Attendance")).toBeInTheDocument();
  });

  it("hides Admin link for educator", async () => {
    mockUserFetch("educator");
    render(<Layout>content</Layout>);
    await waitFor(() =>
      expect(screen.getByText("Dashboard")).toBeInTheDocument(),
    );
    expect(screen.queryByText("Admin")).not.toBeInTheDocument();
  });

  it("shows My Children for guardian", async () => {
    mockUserFetch("guardian");
    render(<Layout>content</Layout>);
    await waitFor(() =>
      expect(screen.getByText("My Children")).toBeInTheDocument(),
    );
  });

  it("hides My Children for educator", async () => {
    mockUserFetch("educator");
    render(<Layout>content</Layout>);
    await waitFor(() =>
      expect(screen.getByText("Dashboard")).toBeInTheDocument(),
    );
    expect(screen.queryByText("My Children")).not.toBeInTheDocument();
  });

  it("shows Announcements for all roles", async () => {
    mockUserFetch("guardian");
    render(<Layout>content</Layout>);
    await waitFor(() =>
      expect(screen.getByText("Announcements")).toBeInTheDocument(),
    );
  });

  it("renders children content", async () => {
    mockUserFetch("admin");
    render(<Layout><div>page content</div></Layout>);
    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("shows sign out button after user loads", async () => {
    mockUserFetch("admin");
    render(<Layout>content</Layout>);
    await waitFor(() =>
      expect(screen.getByText("Sign out")).toBeInTheDocument(),
    );
  });

  it("calls logout and redirects on sign out", async () => {
    mockUserFetch("admin");
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          user: { id: "u-1", name: "Admin", email: "admin@example.com", role: "admin" },
        }),
      })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) });

    render(<Layout>content</Layout>);
    await waitFor(() => screen.getByText("Sign out"));
    fireEvent.click(screen.getByText("Sign out"));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/login"));
  });
});
