import type { User } from '../store/slices/authSlice';

/** Roles allowed into the admin panel at all (H1). Regular `user` is not. */
export function isAdminRole(role: string | null | undefined): boolean {
  if (!role) return false;
  return role === 'admin' || role === 'superadmin' || role.endsWith('_admin');
}

/**
 * Single permission model shared by the sidebar menu and route guards (H5),
 * so hiding a menu item and blocking its URL can never drift apart.
 * - 'always': any admin role
 * - 'admin_only': admin or superadmin (e.g. site settings)
 * - 'superadmin_only': superadmin only (plans/coupons/financial/admins)
 * - anything else: named permission in user.permissions
 */
export function hasPermission(
  user: User | null | undefined,
  permission: string
): boolean {
  if (!user || !isAdminRole(user.role)) return false;
  if (user.role === 'superadmin') return true;
  if (permission === 'always') return true;
  if (permission === 'superadmin_only') return false;
  if (permission === 'admin_only') return user.role === 'admin';
  return !!user.permissions?.includes(permission);
}

/** Decode a JWT payload without verifying (expiry display/gating only;
 *  the server remains the authority and rejects bad tokens with 401). */
export function tokenExpiryMs(token: string | null | undefined): number | null {
  if (!token) return null;
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const exp = JSON.parse(json)?.exp;
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
}

/** Expired (or undecodable) token counts as logged out (M9). */
export function isTokenExpired(token: string | null | undefined): boolean {
  const exp = tokenExpiryMs(token);
  return exp === null || exp <= Date.now();
}

export function clearAuthStorage(): void {
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  } catch {
    /* storage unavailable */
  }
}
