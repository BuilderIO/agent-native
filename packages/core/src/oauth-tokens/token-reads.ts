import { requestScopedMemo } from "../cache/request-scoped-memo.js";

export const oauthTokenReads = requestScopedMemo();
