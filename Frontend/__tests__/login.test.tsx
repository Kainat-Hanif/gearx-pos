import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginPage from "../app/login/page";

// Mock the Next.js router so we can check where the user is sent
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

function mockFetch(ok: boolean, body: object) {
  global.fetch = vi.fn().mockResolvedValue({ ok, json: async () => body }) as unknown as typeof fetch;
}

beforeEach(() => {
  push.mockClear();
  localStorage.clear();
});

describe("Login page", () => {
  test("UT-07: shows the title and both role buttons", () => {
    render(<LoginPage />);
    expect(screen.getByText("Welcome to Zam Zam Autos")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cashier" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Admin" })).toBeInTheDocument();
  });

  test("UT-08: Cashier is selected by default and Admin can be selected", async () => {
    render(<LoginPage />);
    expect(screen.getByRole("button", { name: /Login to POS \(Cashier\)/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Admin" }));
    expect(screen.getByRole("button", { name: /Login to Dashboard \(Admin\)/ })).toBeInTheDocument();
  });

  test("UT-09: blank username and password show a validation message", async () => {
    render(<LoginPage />);
    await userEvent.type(screen.getByPlaceholderText("cashier"), "  ");
    await userEvent.type(screen.getByPlaceholderText("••••••••"), "  ");
    await userEvent.click(screen.getByRole("button", { name: /Login to POS/ }));

    expect(screen.getByText("Please enter both username and password.")).toBeInTheDocument();
  });

  test("UT-10: wrong password shows the message from the server", async () => {
    mockFetch(false, { success: false, message: "Invalid username or password" });
    render(<LoginPage />);
    await userEvent.type(screen.getByPlaceholderText("cashier"), "cashier");
    await userEvent.type(screen.getByPlaceholderText("••••••••"), "wrong123");
    await userEvent.click(screen.getByRole("button", { name: /Login to POS/ }));

    expect(await screen.findByText("Invalid username or password")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  test("UT-11: successful Admin login saves the token and opens the Dashboard", async () => {
    mockFetch(true, { success: true, token: "test-token", user: { role: "Admin", name: "admin" } });
    render(<LoginPage />);
    await userEvent.click(screen.getByRole("button", { name: "Admin" }));
    await userEvent.type(screen.getByPlaceholderText("admin"), "admin");
    await userEvent.type(screen.getByPlaceholderText("••••••••"), "admin123");
    await userEvent.click(screen.getByRole("button", { name: /Login to Dashboard/ }));

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard"));
    expect(localStorage.getItem("gearx_token")).toBe("test-token");
    expect(localStorage.getItem("userRole")).toBe("Admin");
  });

  test("UT-12: successful Cashier login opens the POS page", async () => {
    mockFetch(true, { success: true, token: "t2", user: { role: "Cashier", name: "cashier" } });
    render(<LoginPage />);
    await userEvent.type(screen.getByPlaceholderText("cashier"), "cashier");
    await userEvent.type(screen.getByPlaceholderText("••••••••"), "cashier123");
    await userEvent.click(screen.getByRole("button", { name: /Login to POS/ }));

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/pos"));
  });

  test("UT-13: server not running shows a connection error", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("Failed to fetch")) as unknown as typeof fetch;
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<LoginPage />);
    await userEvent.type(screen.getByPlaceholderText("cashier"), "cashier");
    await userEvent.type(screen.getByPlaceholderText("••••••••"), "cashier123");
    await userEvent.click(screen.getByRole("button", { name: /Login to POS/ }));

    expect(await screen.findByText(/Cannot reach server/)).toBeInTheDocument();
  });
});
