import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import ErrorBanner from "./ErrorBanner";

describe("ErrorBanner", () => {
  it("affiche le message d'erreur", () => {
    render(<ErrorBanner message="Erreur test" onDismiss={() => {}} />);
    expect(screen.getByText("Erreur test")).toBeInTheDocument();
  });

  it("appelle onDismiss au clic sur ✕", () => {
    const dismiss = vi.fn();
    render(<ErrorBanner message="Erreur" onDismiss={dismiss} />);
    fireEvent.click(screen.getByRole("button", { name: /fermer/i }));
    expect(dismiss).toHaveBeenCalledOnce();
  });
});
