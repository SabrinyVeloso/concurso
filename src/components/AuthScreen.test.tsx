import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthScreen } from "./AuthScreen";

const auth = vi.hoisted(() => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
  sendPasswordReset: vi.fn(),
  updatePassword: vi.fn(),
}));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({ ...auth, error: null }),
}));

describe("authentication screen", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
    auth.signUp.mockResolvedValue(true);
    auth.signIn.mockResolvedValue(undefined);
    auth.sendPasswordReset.mockResolvedValue(undefined);
    auth.updatePassword.mockResolvedValue(undefined);
  });

  it("supports registration and explains email confirmation", async () => {
    render(<AuthScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Cadastre-se" }));
    fireEvent.change(screen.getByLabelText("Nome de exibição"), { target: { value: "Sabriny" } });
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "study@example.com" } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "senha-forte-123" } });
    fireEvent.click(screen.getByRole("button", { name: /Criar minha conta/ }));
    await waitFor(() => expect(auth.signUp).toHaveBeenCalledWith("Sabriny", "study@example.com", "senha-forte-123"));
    expect(await screen.findByText(/Seu espaço de estudos está pronto/)).toBeTruthy();
  });

  it("opens password recovery from the login screen", () => {
    render(<AuthScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Esqueci minha senha" }));
    expect(screen.getByRole("heading", { name: "Recuperar senha" })).toBeTruthy();
    expect(screen.queryByLabelText("Senha")).toBeNull();
  });

  it("submits a new password from the recovery callback", async () => {
    render(<AuthScreen resetMode />);
    fireEvent.change(screen.getByLabelText("Nova senha"), { target: { value: "nova-senha-123" } });
    fireEvent.click(screen.getByRole("button", { name: /Salvar nova senha/ }));
    await waitFor(() => expect(auth.updatePassword).toHaveBeenCalledWith("nova-senha-123"));
  });
});
