import { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  Grid,


  Alert,
  CircularProgress,
} from "@mui/material";
import { useAppSelector, useAppDispatch } from "../store/hooks";
import axios from "../config/axios";
import ImageUpload from "../components/shared/ImageUpload";
import { updateUser } from "../store/slices/authSlice";

const ProfilePage = () => {
  const { user } = useAppSelector((state) => state.auth);
  const dispatch = useAppDispatch();

  // Profile State
  const [profileData, setProfileData] = useState({
    firstName: "",
    lastName: "",
    phoneNumber: "",
    avatar: "",
  });
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Password State
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loadingPassword, setLoadingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setProfileData({
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        phoneNumber: user.phoneNumber || "",
        avatar: user.avatar || "",
      });
    }
  }, [user]);

  const handleProfileUpdate = async () => {
    setLoadingProfile(true);
    setProfileMessage(null);
    try {
      const res = await axios.put("/users/profile", profileData);
      dispatch(updateUser({ ...user, ...res.data.data }));
      setProfileMessage({
        type: "success",
        text: "پروفایل با موفقیت بروزرسانی شد",
      });
    } catch (error: any) {
      setProfileMessage({
        type: "error",
        text: error.response?.data?.message || "خطا در بروزرسانی پروفایل",
      });
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleSendOtp = async () => {
    setLoadingPassword(true);
    setPasswordMessage(null);
    try {
      await axios.post("/users/profile/password-otp");
      setOtpSent(true);
      setPasswordMessage({
        type: "success",
        text: "کد تایید به ایمیل شما ارسال شد",
      });
    } catch (error: any) {
      setPasswordMessage({
        type: "error",
        text: error.response?.data?.message || "خطا در ارسال کد تایید",
      });
    } finally {
      setLoadingPassword(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      setPasswordMessage({
        type: "error",
        text: "رمز عبور و تکرار آن مطابقت ندارند",
      });
      return;
    }
    setLoadingPassword(true);
    setPasswordMessage(null);
    try {
      await axios.post("/users/profile/change-password", {
        otp,
        newPassword,
        confirmPassword,
      });
      setPasswordMessage({
        type: "success",
        text: "رمز عبور با موفقیت تغییر کرد",
      });
      setOtpSent(false);
      setOtp("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: any) {
      setPasswordMessage({
        type: "error",
        text: error.response?.data?.message || "خطا در تغییر رمز عبور",
      });
    } finally {
      setLoadingPassword(false);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" fontWeight="bold" sx={{ mb: 3 }}>
        پروفایل کاربری
      </Typography>

      <Grid container spacing={3}>
        {/* Profile Info */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 3, borderRadius: 4 }}>
            <Typography variant="h6" fontWeight="bold" sx={{ mb: 2 }}>
              اطلاعات شخصی
            </Typography>

            {profileMessage && (
              <Alert severity={profileMessage.type} sx={{ mb: 2 }}>
                {profileMessage.text}
              </Alert>
            )}

            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <Box sx={{ display: "flex", justifyContent: "center", mb: 2 }}>
                <ImageUpload
                  label='تصویر پروفایل'
                  value={profileData.avatar}
                  onChange={(url) =>
                    setProfileData({ ...profileData, avatar: url })
                  }
                  onRemove={() =>
                    setProfileData({ ...profileData, avatar: "" })
                  }
                />
              </Box>

              <TextField
                label="نام"
                value={profileData.firstName}
                onChange={(e) =>
                  setProfileData({ ...profileData, firstName: e.target.value })
                }
                fullWidth
              />
              <TextField
                label="نام خانوادگی"
                value={profileData.lastName}
                onChange={(e) =>
                  setProfileData({ ...profileData, lastName: e.target.value })
                }
                fullWidth
              />
              <TextField
                label="شماره تماس"
                value={profileData.phoneNumber}
                onChange={(e) =>
                  setProfileData({
                    ...profileData,
                    phoneNumber: e.target.value,
                  })
                }
                fullWidth
              />

              <Button
                variant="contained"
                onClick={handleProfileUpdate}
                disabled={loadingProfile}
                sx={{ mt: 2 }}
              >
                {loadingProfile ? (
                  <CircularProgress size={24} />
                ) : (
                  "ذخیره تغییرات"
                )}
              </Button>
            </Box>
          </Paper>
        </Grid>

        {/* Change Password */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 3, borderRadius: 4 }}>
            <Typography variant="h6" fontWeight="bold" sx={{ mb: 2 }}>
              تغییر رمز عبور
            </Typography>

            {passwordMessage && (
              <Alert severity={passwordMessage.type} sx={{ mb: 2 }}>
                {passwordMessage.text}
              </Alert>
            )}

            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {!otpSent ? (
                <Box>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 2 }}
                  >
                    برای تغییر رمز عبور، ابتدا باید هویت شما تایید شود. با کلیک
                    بر روی دکمه زیر، یک کد تایید به ایمیل شما ارسال خواهد شد.
                  </Typography>
                  <Button
                    variant="outlined"
                    onClick={handleSendOtp}
                    disabled={loadingPassword}
                    fullWidth
                  >
                    {loadingPassword ? (
                      <CircularProgress size={24} />
                    ) : (
                      "ارسال کد تایید"
                    )}
                  </Button>
                </Box>
              ) : (
                <>
                  <TextField
                    label="کد تایید"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="رمز عبور جدید"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="تکرار رمز عبور جدید"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    fullWidth
                  />

                  <Box sx={{ display: "flex", gap: 2, mt: 2 }}>
                    <Button
                      variant="contained"
                      onClick={handleChangePassword}
                      disabled={loadingPassword}
                      fullWidth
                    >
                      {loadingPassword ? (
                        <CircularProgress size={24} />
                      ) : (
                        "تغییر رمز عبور"
                      )}
                    </Button>
                    <Button
                      variant="outlined"
                      color="error"
                      onClick={() => {
                        setOtpSent(false);
                        setOtp("");
                        setNewPassword("");
                        setConfirmPassword("");
                        setPasswordMessage(null);
                      }}
                    >
                      انصراف
                    </Button>
                  </Box>
                </>
              )}
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default ProfilePage;
