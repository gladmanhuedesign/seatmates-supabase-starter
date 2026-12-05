export function assertEmulationAllowed(isAdmin: boolean, targetExists: boolean, readOnlyCall: boolean) {
  if (!isAdmin) throw new Error("Only platform admins can emulate users");
  if (!targetExists) throw new Error("That user is no longer available");
  if (!readOnlyCall) throw new Error("Emulation is read-only. Exit emulation to make changes.");
}