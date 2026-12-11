import axios from "../config/axios";

/**
 * First-run setup check: true while no superadmin exists in the DB.
 * Returns null when the backend is unreachable so callers can degrade
 * gracefully instead of trapping the user in a redirect loop.
 * Result is cached for the session once setup is known to be done.
 */
let cachedNeedsSetup: boolean | null = null;

export async function fetchNeedsSetup(
  force = false
): Promise<boolean | null> {
  if (!force && cachedNeedsSetup === false) return false;
  try {
    const res = await axios.get("/auth/setup/status");
    const needs = res.data?.data?.needsSetup === true;
    cachedNeedsSetup = needs;
    return needs;
  } catch {
    return null;
  }
}

export function markSetupDone(): void {
  cachedNeedsSetup = false;
}
