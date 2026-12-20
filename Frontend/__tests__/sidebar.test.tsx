import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode, MouseEventHandler } from "react";
import Sidebar from "../components/Sidebar";

// Mock Next.js navigation and Link (the sidebar is shown on the POS page)
const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  usePathname: () => "/pos",
}));
vi.mock("next/link", () => ({
  default: ({ href, children, onClick, className }: { href: string; children: ReactNode; onClick?: MouseEventHandler; className?: string }) => (
    <a href={href} onClick={onClick} className={className}>{children}</a>
  ),
}));

function loginAs(role: "Admin" | "Cashier") {
  localStorage.setItem("gearx_token", "token");
  localStorage.setItem("userRole", role);
  localStorage.setItem("username", role.toLowerCase());
}

beforeEach(() => {
  localStorage.clear();
  push.mockClear();
  replace.mockClear();
  document.documentElement.removeAttribute("data-theme");
});

describe("Sidebar (role based access)", () => {
  test("UT-14: Cashier sees the Dashboard link as Locked", async () => {
    loginAs("Cashier");
    render(<Sidebar />);
    expect(await screen.findByText("Locked")).toBeInTheDocument();
    expect(screen.getByText("cashier")).toBeInTheDocument();
  });

  test("UT-15: Cashier clicking Dashboard gets an Access Denied message", async () => {
    loginAs("Cashier");
    render(<Sidebar />);
    await userEvent.click(await screen.findByText("Dashboard"));
    expect(screen.getByText("Access Denied!")).toBeInTheDocument();
  });

  test("UT-16: Admin sees Dashboard with an Admin badge and no lock", async () => {
    loginAs("Admin");
    render(<Sidebar />);
    expect(await screen.findByText("admin")).toBeInTheDocument();
    expect(screen.queryByText("Locked")).not.toBeInTheDocument();
  });

  test("UT-17: User without a token is sent to the login page", () => {
    render(<Sidebar />);
    expect(replace).toHaveBeenCalledWith("/login");
  });

  test("UT-18: Logout removes the token and opens the login page", async () => {
    loginAs("Admin");
    render(<Sidebar />);
    await userEvent.click(await screen.findByText("Logout"));
    expect(localStorage.getItem("gearx_token")).toBeNull();
    expect(push).toHaveBeenCalledWith("/login");
  });

  test("UT-19: Theme button switches to dark mode", async () => {
    loginAs("Admin");
    render(<Sidebar />);
    await userEvent.click(await screen.findByLabelText("Toggle Theme"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem("gearx_theme")).toBe("dark");
  });
});
