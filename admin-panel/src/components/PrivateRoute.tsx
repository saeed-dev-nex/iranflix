import { useEffect } from "react";
import { Navigate, Outlet, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "../store";
import { logout } from "../store/slices/authSlice";
import { isAdminRole, isTokenExpired, tokenExpiryMs } from "../utils/auth";
import { fetchNeedsSetup } from "../utils/setup";

/**
 * Panel gate (H1/M9): requires an unexpired token AND an admin role.
 * Previously any token string in localStorage opened every admin route.
 * Also schedules logout at token expiry so an open panel does not linger
 * authenticated past the token's lifetime.
 */
const PrivateRoute = () => {
  const { isAuthenticated, token, user } = useSelector(
    (state: RootState) => state.auth
  );
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const valid =
    isAuthenticated && !isTokenExpired(token) && isAdminRole(user?.role);

  // First-run: while no superadmin exists the wizard owns the panel.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const needs = await fetchNeedsSetup();
      if (!cancelled && needs === true) {
        navigate("/setup", { replace: true });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  useEffect(() => {
    if (!valid) {
      if (isAuthenticated) dispatch(logout());
      return;
    }
    const exp = tokenExpiryMs(token);
    if (!exp) return;
    const timer = setTimeout(
      () => {
        dispatch(logout());
        navigate("/login", { replace: true });
      },
      Math.max(0, exp - Date.now())
    );
    return () => clearTimeout(timer);
  }, [valid, isAuthenticated, token, dispatch, navigate]);

  return valid ? <Outlet /> : <Navigate to="/login" replace />;
};

export default PrivateRoute;
