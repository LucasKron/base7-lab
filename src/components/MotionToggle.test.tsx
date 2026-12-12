import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { isMotionPaused, MOTION_KEY, resetMotionPreference, setMotionPaused } from "@/lib/motionPreference";
import { MotionToggle, PAUSE_LABEL, RESUME_LABEL } from "./MotionToggle";

type Listener = () => void;

function mockReduced(initial: boolean) {
  const listeners: Listener[] = [];
  const state = { matches: initial };
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({
    get matches() {
      return state.matches;
    },
    media,
    addEventListener: (_: string, fn: Listener) => listeners.push(fn),
    removeEventListener: vi.fn(),
  }));
  return (value: boolean) => {
    state.matches = value;
    listeners.forEach((fn) => fn());
  };
}

describe("MotionToggle", () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMotionPreference();
  });
  afterEach(() => {
    // @ts-expect-error limpeza do mock
    delete window.matchMedia;
  });

  it("sem matchMedia (sem como saber se há movimento) fica oculto", () => {
    // @ts-expect-error simula navegador sem matchMedia
    delete window.matchMedia;
    render(<MotionToggle />);
    expect(screen.getByRole("button", { hidden: true })).not.toBeVisible();
  });

  it("com movimento permitido, aparece com nome acessível de pausar", () => {
    mockReduced(false);
    render(<MotionToggle />);
    const button = screen.getByRole("button", { name: PAUSE_LABEL });
    expect(button).toBeVisible();
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("title", PAUSE_LABEL);
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("com teclado: Enter pausa e Espaço reativa, salvando a escolha", async () => {
    mockReduced(false);
    const user = userEvent.setup();
    render(<MotionToggle />);
    await user.tab();
    expect(screen.getByRole("button", { name: PAUSE_LABEL })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(isMotionPaused()).toBe(true);
    expect(window.localStorage.getItem(MOTION_KEY)).toBe("pausado");
    const resume = screen.getByRole("button", { name: RESUME_LABEL });
    expect(resume).toHaveFocus();
    expect(resume).toHaveAttribute("data-paused", "true");
    await user.keyboard(" ");
    expect(isMotionPaused()).toBe(false);
    expect(screen.getByRole("button", { name: PAUSE_LABEL })).toHaveFocus();
  });

  it("mostra o estado salvo e acompanha mudanças feitas fora dele", () => {
    window.localStorage.setItem(MOTION_KEY, "pausado");
    mockReduced(false);
    render(<MotionToggle />);
    expect(screen.getByRole("button", { name: RESUME_LABEL })).toBeVisible();
    act(() => setMotionPaused(false));
    expect(screen.getByRole("button", { name: PAUSE_LABEL })).toBeVisible();
  });

  it("com movimento reduzido some, e volta se a preferência mudar", () => {
    const setReduced = mockReduced(true);
    render(<MotionToggle />);
    expect(screen.queryByRole("button")).toBeNull();
    act(() => setReduced(false));
    expect(screen.getByRole("button", { name: PAUSE_LABEL })).toBeVisible();
  });
});
