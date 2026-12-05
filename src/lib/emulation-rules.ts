/** `accountChange` marks irreversible account operations (deletion), which never run while emulating. */
export function assertEmulationAllowed(isAdmin: boolean, targetExists: boolean, accountChange = false) {
  if (!isAdmin) throw new Error("Only platform admins can emulate users");
  if (!targetExists) throw new Error("That user is no longer available");
  if (accountChange) throw new Error("Account deletion isn't available while emulating. Exit emulation first.");
}
