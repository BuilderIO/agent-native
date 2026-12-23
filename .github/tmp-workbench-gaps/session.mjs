// The mouse helpers and the app of one case: how they end, and that nothing is pressed after a stop.
export class Session {
  /** True only after the last case, when its helpers and its app were certainly gone. */
  ended = false;
  #tools;
  #programs;
  /** `programs` makes the helpers of one case. `closeApp` says whether the app is certainly gone. */
  constructor(tools) {
    this.#tools = tools;
  }
  begin() {
    this.ended = false;
    this.#programs = this.#tools.programs();
  }
  /** Runs the mouse helper once. After `halt` this throws, for the rest of the case. */
  press(file, args, ms) {
    return this.#programs.run(file, args, ms);
  }
  /** No more input in this case. Says whether every helper is certainly gone. */
  async halt() {
    return this.#programs.close();
  }
  /** Always tries both, and the helper first, so that it can release the button over its window. */
  async close() {
    const helpers = await this.halt().catch(() => false);
    const app = await this.#tools.closeApp().catch(() => false);
    if (!helpers || !app) this.#tools.log("NOT_ENDED", { helpers, app });
    return (this.ended = helpers === true && app === true);
  }
}
