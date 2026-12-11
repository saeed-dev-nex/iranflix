import { useEffect, useState } from "react";
import {
  Box,
  Button,
  TextField,
  Typography,
  Paper,
  CircularProgress,
  Stepper,
  Step,
  StepLabel,
  Alert,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios from "../config/axios";
import { loginSuccess } from "../store/slices/authSlice";
import type { RootState } from "../store";
import { fetchNeedsSetup, markSetupDone } from "../utils/setup";
import { getErrorMessage, toast } from "../utils/notify";

const STEPS = ["خوش‌آمدید", "ساخت حساب سوپرادمین", "اتمام"];

/**
 * First-run wizard: shown only while no superadmin exists. Once one is
 * created the backend route returns 404 and this page redirects away.
 */
const SetupPage = () => {
  const [checking, setChecking] = useState(true);
  const [backendDown, setBackendDown] = useState(false);
  const [step, setStep] = useState(0);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(
    (state: RootState) => state.auth.isAuthenticated
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const needs = await fetchNeedsSetup(true);
      if (cancelled) return;
      if (needs === false) {
        navigate(isAuthenticated ? "/" : "/login", { replace: true });
        return;
      }
      setBackendDown(needs === null);
      setChecking(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const validate = (): string => {
    if (!/^[A-Za-z0-9_.-]{3,30}$/.test(username.trim())) {
      return "نام کاربری باید ۳ تا ۳۰ کاراکتر و شامل حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشد.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return "ایمیل معتبر وارد کنید.";
    }
    if (password.length < 8) {
      return "رمز عبور باید حداقل ۸ کاراکتر باشد.";
    }
    if (password !== confirm) {
      return "رمز عبور و تکرار آن یکسان نیستند.";
    }
    return "";
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await axios.post("/auth/setup/superadmin", {
        username: username.trim(),
        email: email.trim(),
        password,
      });
      markSetupDone();
      dispatch(loginSuccess({ token: res.data.token, user: res.data.data }));
      setStep(2);
      toast.success("حساب سوپرادمین ساخته شد. خوش آمدید!");
    } catch (err) {
      setError(
        getErrorMessage(err, "ساخت حساب ناموفق بود. دوباره تلاش کنید.")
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
        p: 2,
      }}
    >
      <Paper
        elevation={3}
        sx={{
          p: 4,
          width: "100%",
          maxWidth: 480,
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
          راه‌اندازی اولیه IRFLIX
        </Typography>

        {checking ? (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress aria-label="در حال بررسی وضعیت راه‌اندازی" />
          </Box>
        ) : backendDown ? (
          <>
            <Alert severity="error" sx={{ mb: 3 }}>
              ارتباط با سرور برقرار نشد. مطمئن شوید بک‌اند در حال اجراست و
              دوباره تلاش کنید.
            </Alert>
            <Button
              fullWidth
              variant="contained"
              onClick={() => window.location.reload()}
            >
              تلاش مجدد
            </Button>
          </>
        ) : (
          <>
            <Stepper activeStep={step} sx={{ mb: 4 }}>
              {STEPS.map((label) => (
                <Step key={label}>
                  <StepLabel>{label}</StepLabel>
                </Step>
              ))}
            </Stepper>

            {step === 0 && (
              <>
                <Typography sx={{ mb: 2 }}>
                  به پنل مدیریت IRFLIX خوش آمدید. هنوز هیچ سوپرادمینی در
                  سیستم وجود ندارد؛ در قدم بعدی حساب سوپرادمین را می‌سازید و
                  مستقیم وارد پنل می‌شوید.
                </Typography>
                <Alert severity="info" sx={{ mb: 3 }}>
                  این صفحه فقط در اولین راه‌اندازی نمایش داده می‌شود و پس از
                  ساخت سوپرادمین برای همیشه غیرفعال می‌شود.
                </Alert>
                <Button
                  fullWidth
                  variant="contained"
                  onClick={() => setStep(1)}
                >
                  شروع ساخت حساب
                </Button>
              </>
            )}

            {step === 1 && (
              <form onSubmit={handleCreate}>
                {error && (
                  <Typography color="error" align="center" sx={{ mb: 2 }}>
                    {error}
                  </Typography>
                )}
                <TextField
                  fullWidth
                  label="نام کاربری"
                  autoComplete="username"
                  required
                  margin="normal"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  dir="ltr"
                />
                <TextField
                  fullWidth
                  label="ایمیل"
                  type="email"
                  autoComplete="email"
                  required
                  margin="normal"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  dir="ltr"
                />
                <TextField
                  fullWidth
                  label="رمز عبور (حداقل ۸ کاراکتر)"
                  type="password"
                  autoComplete="new-password"
                  required
                  margin="normal"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  dir="ltr"
                />
                <TextField
                  fullWidth
                  label="تکرار رمز عبور"
                  type="password"
                  autoComplete="new-password"
                  required
                  margin="normal"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  dir="ltr"
                  sx={{ mb: 3 }}
                />
                <Box display="flex" gap={2}>
                  <Button
                    variant="outlined"
                    onClick={() => setStep(0)}
                    disabled={loading}
                  >
                    بازگشت
                  </Button>
                  <Button
                    type="submit"
                    fullWidth
                    variant="contained"
                    disabled={loading}
                  >
                    {loading ? (
                      <CircularProgress size={24} aria-label="در حال ساخت حساب" />
                    ) : (
                      "ساخت سوپرادمین"
                    )}
                  </Button>
                </Box>
              </form>
            )}

            {step === 2 && (
              <>
                <Alert severity="success" sx={{ mb: 3 }}>
                  حساب سوپرادمین با موفقیت ساخته شد و وارد حساب خود شده‌اید.
                </Alert>
                <Button
                  fullWidth
                  variant="contained"
                  onClick={() => navigate("/", { replace: true })}
                >
                  ورود به پنل مدیریت
                </Button>
              </>
            )}
          </>
        )}
      </Paper>
    </Box>
  );
};

export default SetupPage;
