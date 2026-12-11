import React from "react";
import {
  Dialog,
  DialogContent,
  CircularProgress,
  Typography,
  Box,
} from "@mui/material";

interface LoadingModalProps {
  open: boolean;
  message?: string;
}

const LoadingModal: React.FC<LoadingModalProps> = ({
  open,
  message = "لطفا صبر کنید...",
}) => {
  return (
    <Dialog
      open={open}
      PaperProps={{
        sx: {
          borderRadius: 4,
          bgcolor: "background.paper",
          backgroundImage: "none",
          border: "1px solid rgba(255,255,255,0.1)",
          minWidth: 250,
          textAlign: "center",
          p: 2,
        },
      }}
    >
      <DialogContent
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 2,
        }}
      >
        <CircularProgress size={40} thickness={4} sx={{ color: "#00F0FF" }} />
        <Typography variant="body1" fontWeight="medium">
          {message}
        </Typography>
      </DialogContent>
    </Dialog>
  );
};

export default LoadingModal;
