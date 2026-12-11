export const GITHUB_API_BASE_URL = "https://api.github.com";
export const GITHUB_WEB_BASE_URL = "https://github.com";

const REPOSITORY_PART = /^[A-Za-z0-9_.-]{1,100}$/;

export type FetchLike = typeof fetch;

export interface GitHubRepositoryName {
  owner: string;
  repo: string;
}

export function trimBaseUrl(url: string): string {
  return url.replace(/\/+$/, "");
}

export function gitHubHeaders(
  authorization: string,
  hasBody: boolean,
): Record<string, string> {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${authorization}`,
    "X-GitHub-Api-Version": "2022-11-28",
    ...(hasBody ? { "Content-Type": "application/json" } : {}),
  };
}

function repositoryPart(value: string, label: string): string {
  if (!REPOSITORY_PART.test(value) || value === "." || value === "..") {
    throw new Error(
      `Invalid GitHub ${label} "${value}". Expected letters, numbers, dot, underscore, or hyphen.`,
    );
  }
  return encodeURIComponent(value);
}

export function repositoryPath(repository: GitHubRepositoryName): string {
  return `/repos/${repositoryPart(repository.owner, "owner")}/${repositoryPart(repository.repo, "repository")}`;
}

export function encodePathSegments(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

export function readRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function readString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}
