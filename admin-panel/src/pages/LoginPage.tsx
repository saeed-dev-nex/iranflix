import { useEffect, useState } from "react";
import {
  Box,
  Button,
  TextField,
  Typography,
  Paper,
  CircularProgress,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import axios from "../config/axios";
import { loginSuccess } from "../store/slices/authSlice";
import { clearAuthStorage, isAdminRole } from "../utils/auth";
import { fetchNeedsSetup } from "../utils/setup";
import { toast } from "../utils/notify";

const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  // First-run: no superadmin yet -> force the setup wizard.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const needs = await fetchNeedsSetup();
      if (cancelled) return;
      if (needs === true) {
        navigate("/setup", { replace: true });
      } else if (needs === null) {
        toast.error("ارتباط با سرور برقرار نشد؛ وضعیت راه‌اندازی بررسی نشد.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    // M10: basic client-side validation before hitting the API.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("ایمیل معتبر وارد کنید.");
      return;
    }
    if (!password) {
      setError("رمز عبور را وارد کنید.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await axios.post("/auth/login", {
        email: email.trim(),
        password,
      });
      const user = res.data.data;
      // H1: the shared login endpoint accepts regular users too; only
      // admin roles may enter the panel. Reject and drop the token.
      if (!res.data.token || !isAdminRole(user?.role)) {
        clearAuthStorage();
        setError("این حساب دسترسی مدیریتی ندارد و اجازه ورود به پنل را ندارد.");
        return;
      }
      dispatch(loginSuccess({ token: res.data.token, user }));
      navigate("/");
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          "ورود ناموفق بود. ایمیل و رمز عبور را بررسی کنید."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        height: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #0B0E14 0%, #1a1f2e 100%)",
      }}
    >
      <Paper
        elevation={3}
        sx={{
          p: 4,
          width: "100%",
          maxWidth: 400,
          background: "rgba(21, 25, 33, 0.7)",
          backdropFilter: "blur(10px)",
          border: "1px solid rgba(255, 255, 255, 0.1)",
          borderRadius: 2,
        }}
      >
        <Typography
          variant="h4"
          align="center"
          gutterBottom
          color="primary"
          sx={{ fontWeight: "bold", mb: 3 }}
        >
          ورود به پنل
        </Typography>
        {error && (
          <Typography color="error" align="center" sx={{ mb: 2 }}>
            {error}
          </Typography>
        )}
        <form onSubmit={handleLogin}>
          <TextField
            fullWidth
            label="ایمیل"
            type="email"
            autoComplete="email"
            required
            margin="normal"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            sx={{ mb: 2 }}
            dir="ltr"
          />
          <TextField
            fullWidth
            label="رمز عبور"
            type="password"
            autoComplete="current-password"
            required
            margin="normal"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            sx={{ mb: 3 }}
            dir="ltr"
          />
          <Button
            fullWidth
            variant="contained"
            size="large"
            type="submit"
            disabled={loading}
            sx={{
              background: "linear-gradient(45deg, #00F0FF 30%, #00C2FF 90%)",
              color: "#000",
              fontWeight: "bold",
            }}
          >
            {loading ? <CircularProgress size={24} /> : "ورود"}
          </Button>
        </form>
      </Paper>
    </Box>
  );
};

export default LoginPage;
