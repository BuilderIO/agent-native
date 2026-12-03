---
"@agent-native/core": patch
---

The provider corpus-job and GitHub repository-files actions built by `createProviderCorpusJobAction` and `createGitHubRepoFilesAction` are now `mcpTool: false`: they stay with the app's own agent and are not served to outside agents over MCP.
