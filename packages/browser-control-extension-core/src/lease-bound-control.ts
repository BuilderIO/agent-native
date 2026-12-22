import { BrowserControlService } from "./browser-control";
import { normalizeAllowedOrigin, parseNativeRequest } from "./policy";
import type { NativeRequest } from "./protocol";

type Grant = { tabId: number; origins: Set<string> };
/** The host supplies grants from trusted approval state, never from a model command. */
export class LeaseBoundControl {
  private readonly grants = new Map<string, Grant>();
  readonly engine = new BrowserControlService({ guardNavigation: true });
  grant(taskId: string, tabId: number, origins: string[]): void {
    if (
      !taskId ||
      !Number.isInteger(tabId) ||
      tabId < 0 ||
      !origins.length ||
      this.grants.has(taskId)
    )
      throw new Error("Invalid or duplicate grant");
    this.grants.set(taskId, {
      tabId,
      origins: new Set(origins.map(normalizeAllowedOrigin)),
    });
  }
  async execute(input: NativeRequest): Promise<unknown> {
    const request = parseNativeRequest(input);
    const grant = this.grants.get(request.taskId);
    if (!grant) throw new Error("Task has no active tab grant");
    if (request.command.type === "attach") {
      const requested = new Set(
        request.command.allowedOrigins.map(normalizeAllowedOrigin),
      );
      if (
        request.command.tabId !== grant.tabId ||
        requested.size !== grant.origins.size ||
        [...requested].some((origin) => !grant.origins.has(origin))
      )
        throw new Error("Attach is outside the task grant");
    }
    return this.engine.execute(request);
  }
  async revoke(taskId: string): Promise<void> {
    if (!this.grants.delete(taskId)) return;
    await this.engine.execute({
      id: "revoke",
      taskId,
      command: { type: "stop" },
    });
  }
  async emergencyStopAll(): Promise<void> {
    this.grants.clear();
    await this.engine.emergencyStopAll();
  }
}
