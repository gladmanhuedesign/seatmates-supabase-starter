/** Demo content is visible only to its owner or a verified platform admin. */
export function demoAccessAllowed(input: { isDemo: boolean; ownerId: string; userId: string; siteAdmin: boolean; verifiedEmulation: boolean }): boolean {
  return !input.isDemo || input.userId === input.ownerId || input.siteAdmin || input.verifiedEmulation;
}
