import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const mockPush = jest.fn();
jest.mock("next/router", () => ({
  useRouter: () => ({ push: mockPush, pathname: "/classes" }),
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

let ClassesPage: any;
beforeAll(async () => {
  ClassesPage = (await import("../pages/classes/index")).default;
});

beforeEach(() => {
  mockFetch.mockClear();
  mockPush.mockClear();
});

const sampleClasses = [
  { id: "cls-1", name: "Sunshine", description: "Morning class", childCount: 3, educatorCount: 1 },
  { id: "cls-2", name: "Rainbow", description: "Afternoon class", childCount: 2, educatorCount: 2 },
];

describe("Classes page", () => {
  it("renders page heading", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: [] }) });

    render(<ClassesPage />);
    expect(screen.getByText("Class Management")).toBeInTheDocument();
  });

  it("shows empty state when no classes", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "educator" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: [] }) });

    render(<ClassesPage />);
    await waitFor(() =>
      expect(screen.getByText(/no classes yet/i)).toBeInTheDocument(),
    );
  });

  it("renders class list", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: sampleClasses }) });

    render(<ClassesPage />);
    await waitFor(() => expect(screen.getByText("Sunshine")).toBeInTheDocument());
    expect(screen.getByText("Rainbow")).toBeInTheDocument();
  });

  it("shows create class form for admin", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: [] }) });

    render(<ClassesPage />);
    await waitFor(() =>
      expect(screen.getByText("Create Class")).toBeInTheDocument(),
    );
    expect(screen.getByPlaceholderText("Class name *")).toBeInTheDocument();
  });

  it("hides create form for educator", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "educator" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: [] }) });

    render(<ClassesPage />);
    await waitFor(() =>
      expect(screen.queryByText("Create Class")).not.toBeInTheDocument(),
    );
  });

  it("shows member counts in class list", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: sampleClasses }) });

    render(<ClassesPage />);
    await waitFor(() => screen.getByText("Sunshine"));
    expect(screen.getByText("3 children · 1 educators")).toBeInTheDocument();
  });

  it("submits create class form", async () => {
    const newClass = { id: "cls-3", name: "Stars", description: "", childCount: 0, educatorCount: 0 };
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { role: "admin" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ class: newClass }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ classes: [newClass] }) });

    render(<ClassesPage />);
    await waitFor(() => screen.getByPlaceholderText("Class name *"));

    fireEvent.change(screen.getByPlaceholderText("Class name *"), {
      target: { value: "Stars" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create/i }));

    await waitFor(() =>
      expect(screen.getByText("Class created!")).toBeInTheDocument(),
    );
  });
});
