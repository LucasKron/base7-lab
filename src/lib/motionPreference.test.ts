import {
  isMotionPaused,
  MOTION_KEY,
  resetMotionPreference,
  setMotionPaused,
  subscribeMotionPaused,
} from "./motionPreference";

describe("motionPreference", () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMotionPreference();
  });
  afterEach(() => vi.restoreAllMocks());

  it("começa em movimento quando nada foi salvo", () => {
    expect(isMotionPaused()).toBe(false);
  });

  it("lê a pausa salva numa visita anterior", () => {
    window.localStorage.setItem(MOTION_KEY, "pausado");
    expect(isMotionPaused()).toBe(true);
  });

  it("salva, avisa os ouvintes e apaga ao reativar", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeMotionPaused(listener);
    setMotionPaused(true);
    expect(isMotionPaused()).toBe(true);
    expect(window.localStorage.getItem(MOTION_KEY)).toBe("pausado");
    setMotionPaused(false);
    expect(window.localStorage.getItem(MOTION_KEY)).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    setMotionPaused(true);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("sem acesso ao armazenamento, a pausa vale na sessão", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    expect(isMotionPaused()).toBe(false);
    expect(() => setMotionPaused(true)).not.toThrow();
    expect(isMotionPaused()).toBe(true);
  });
});
