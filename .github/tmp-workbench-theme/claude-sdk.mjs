// Offline stand-in for the package that VS Code uses for Claude. It has an account and one made-up model, because VS Code keeps a
// permission level only for an agent with an account. It can't answer a message: anything else that VS Code asks fails. No network,
// no files, no process of its own.
const nothing = async () => undefined;
const none = async () => [];
export const listSessions = none;
export const getSessionInfo = nothing;
export const getSessionMessages = none;
export const listSubagents = none;
export const getSubagentMessages = none;
export const query = () => ({
  accountInfo: async () => ({ apiProvider: "firstParty", tokenSource: "stand-in" }),
  supportedModels: async () => [{ value: "claude-cove", displayName: "Cove", description: "Offline" }],
  close() {},
});
const refuse = () => {
  throw Error("The stand-in for Claude can't do this");
};
export { refuse as startup, refuse as forkSession, refuse as deleteSession, refuse as createSdkMcpServer, refuse as tool };
