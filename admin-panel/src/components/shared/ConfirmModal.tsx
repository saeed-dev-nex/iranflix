import React from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
  Box,
  Typography,
  CircularProgress,
} from "@mui/material";
import { Warning, Info, CheckCircle, XCircle } from "@phosphor-icons/react";

interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: "warning" | "info" | "success" | "error";
  loading?: boolean;
}

const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = "تایید",
  cancelText = "انصراف",
  type = "warning",
  loading = false,
}) => {
  const getIcon = () => {
    switch (type) {
      case "warning":
        return <Warning size={48} color="#FFC107" weight="fill" />;
      case "error":
        return <XCircle size={48} color="#FF5252" weight="fill" />;
      case "success":
        return <CheckCircle size={48} color="#4CAF50" weight="fill" />;
      case "info":
      default:
        return <Info size={48} color="#2196F3" weight="fill" />;
    }
  };

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      PaperProps={{
        sx: {
          borderRadius: 4,
          bgcolor: "background.paper",
          backgroundImage: "none",
          border: "1px solid rgba(255,255,255,0.1)",
          minWidth: 300,
          textAlign: "center",
        },
      }}
    >
      <Box
        sx={{
          p: 3,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <Box sx={{ mb: 2 }}>{getIcon()}</Box>
        <DialogTitle sx={{ p: 0, mb: 1, fontWeight: "bold" }}>
          {title}
        </DialogTitle>
        <DialogContent sx={{ p: 0, mb: 3 }}>
          <DialogContentText sx={{ color: "text.secondary" }}>
            {message}
          </DialogContentText>
        </DialogContent>
        <DialogActions
          sx={{ p: 0, width: "100%", justifyContent: "center", gap: 2 }}
        >
          <Button
            variant="outlined"
            onClick={onClose}
            disabled={loading}
            sx={{
              borderRadius: 2,
              px: 3,
              borderColor: "rgba(255,255,255,0.2)",
              color: "text.secondary",
              display: !cancelText ? "none" : "inline-flex",
            }}
          >
            {cancelText}
          </Button>
          <Button
            variant="contained"
            onClick={onConfirm}
            disabled={loading}
            color={
              type === "error"
                ? "error"
                : type === "success"
                ? "success"
                : "primary"
            }
            sx={{ borderRadius: 2, px: 3, minWidth: 100 }}
          >
            {loading ? (
              <CircularProgress size={24} color="inherit" />
            ) : (
              confirmText
            )}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

export default ConfirmModal;
