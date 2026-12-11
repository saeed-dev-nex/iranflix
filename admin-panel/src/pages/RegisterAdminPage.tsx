import { useState, useEffect } from "react";
import {

  Button,
  TextField,
  Typography,
  Paper,
  Container,
  CircularProgress,
  Alert,
} from "@mui/material";
import { useSearchParams, useNavigate } from "react-router-dom";
import axios from "../config/axios";
import { useFormik } from "formik";
import * as yup from "yup";

import { toast, notifyError } from '../utils/notify';

const validationSchema = yup.object({
  username: yup.string().required("نام کاربری الزامی است"),
  password: yup
    .string()
    .min(8, "رمز عبور باید حداقل ۸ کاراکتر باشد")
    .required("رمز عبور الزامی است"),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref("password"), undefined], "رمز عبور مطابقت ندارد")
    .required("تکرار رمز عبور الزامی است"),
});

const RegisterAdminPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token");
  // Remove the invite token from the address bar/history once read (M1).
  useEffect(() => {
    if (token) window.history.replaceState(null, '', window.location.pathname);
  }, [token]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const formik = useFormik({
    initialValues: {
      username: "",
      password: "",
      confirmPassword: "",
    },
    validationSchema: validationSchema,
    onSubmit: async (values) => {
      if (!token) {
        setError("توکن نامعتبر است");
        return;
      }
      setLoading(true);
      setError("");
      try {
        await axios.post(`/auth/register-admin?token=${token}`, {
          username: values.username,
          password: values.password,
        });
        toast.success("ثبت‌نام با موفقیت انجام شد. وارد شوید.");
        navigate("/login");
      } catch (err: any) {
        notifyError(err);
        setError(err.response?.data?.message || "خطا در ثبت‌نام");
      } finally {
        setLoading(false);
      }
    },
  });

  if (!token) {
    return (
      <Container maxWidth="sm" sx={{ mt: 8, textAlign: "center" }}>
        <Alert severity="error">لینک دعوت نامعتبر است یا منقضی شده است.</Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="sm" sx={{ mt: 8 }}>
      <Paper sx={{ p: 4, borderRadius: 4 }}>
        <Typography variant="h4" fontWeight="bold" align="center" mb={4}>
          تکمیل ثبت‌نام ادمین
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        <form onSubmit={formik.handleSubmit}>
          <TextField
            fullWidth
            label="نام کاربری"
            name="username"
            value={formik.values.username}
            onChange={formik.handleChange}
            error={formik.touched.username && Boolean(formik.errors.username)}
            helperText={formik.touched.username && formik.errors.username}
            sx={{ mb: 3 }}
          />
          <TextField
            fullWidth
            label="رمز عبور"
            name="password"
            type="password"
            value={formik.values.password}
            onChange={formik.handleChange}
            error={formik.touched.password && Boolean(formik.errors.password)}
            helperText={formik.touched.password && formik.errors.password}
            sx={{ mb: 3 }}
          />
          <TextField
            fullWidth
            label="تکرار رمز عبور"
            name="confirmPassword"
            type="password"
            value={formik.values.confirmPassword}
            onChange={formik.handleChange}
            error={
              formik.touched.confirmPassword &&
              Boolean(formik.errors.confirmPassword)
            }
            helperText={
              formik.touched.confirmPassword && formik.errors.confirmPassword
            }
            sx={{ mb: 4 }}
          />

          <Button
            fullWidth
            variant="contained"
            size="large"
            type="submit"
            disabled={loading}
            sx={{
              background: "linear-gradient(45deg, #00F0FF, #7000FF)",
              height: 50,
            }}
          >
            {loading ? (
              <CircularProgress size={24} color="inherit" />
            ) : (
              "ثبت‌نام"
            )}
          </Button>
        </form>
      </Paper>
    </Container>
  );
};

export default RegisterAdminPage;
