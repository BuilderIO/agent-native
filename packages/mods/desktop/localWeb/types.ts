export interface LocalWebMod {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly prepare?: (profile: string, enabled: boolean) => Promise<void>;
  // Served from the gateway and added to the app's HTML pages while the mod is on.
  readonly style?: string;
  readonly script?: string;
  readonly downloadFilename?: string;
}
