import {
  Box,
  Card,
  CardMedia,
  Chip,
  Stack,
  Typography,
  CardContent,
  CardActions,
  Button,
  IconButton,
  Avatar,
  Menu,
  MenuItem,
} from "@mui/material";
import { getStatusColor, getStatusLabel } from "../../utils/helperFunctions";
import type { Film } from "../../types";
import {
  EyeIcon,
  PencilSimpleIcon,
  StarIcon,
  TrashIcon,
  ArrowCounterClockwise,
} from "@phosphor-icons/react";
import { useState } from "react";

function CustomCardContent({
  media,
  deleteHandler,
  editHandler,
  changeStatusHandler,
  isArchived = false,
}: {
  media: Film;
  deleteHandler: (id: string) => void;
  editHandler?: (id: string) => void;
  changeStatusHandler?: (
    id: string,
    status: "published" | "draft" | "archived"
  ) => void;
  isArchived?: boolean;
}) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleStatusChange = (status: "published" | "draft" | "archived") => {
    if (changeStatusHandler) {
      changeStatusHandler(media.id, status);
    }
    handleClose();
  };

  return (
    <Card
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.paper",
        backgroundImage: "none",
        borderRadius: 4,
        border: "1px solid rgba(255,255,255,0.05)",
        transition: "all 0.3s ease",
        "&:hover": {
          transform: "translateY(-5px)",
          boxShadow: "0 10px 30px rgba(0,0,0,0.5)",
          borderColor: "rgba(0, 240, 255, 0.3)",
        },
      }}
    >
      {/* Poster & Status Badge */}
      <Box sx={{ position: "relative" }}>
        <CardMedia
          component="img"
          image={media.poster}
          alt={media.titleEn}
          sx={{ height: 280, objectFit: "cover" }}
        />
        <Box sx={{ position: "absolute", top: 10, right: 10 }}>
          <Chip
            label={getStatusLabel(media.status)}
            color={getStatusColor(media.status)}
            size="small"
            onClick={changeStatusHandler ? handleClick : undefined}
            sx={{
              fontWeight: "bold",
              backdropFilter: "blur(10px)",
              cursor: changeStatusHandler ? "pointer" : "default",
            }}
          />
          <Menu
            anchorEl={anchorEl}
            open={open}
            onClose={handleClose}
            MenuListProps={{
              "aria-labelledby": "basic-button",
            }}
          >
            <MenuItem onClick={() => handleStatusChange("published")}>
              منتشر شده
            </MenuItem>
            <MenuItem onClick={() => handleStatusChange("draft")}>
              پیش‌نویس
            </MenuItem>
            <MenuItem onClick={() => handleStatusChange("archived")}>
              آرشیو
            </MenuItem>
          </Menu>
        </Box>
        <Box
          sx={{
            position: "absolute",
            bottom: 10,
            left: 10,
            bgcolor: "rgba(0,0,0,0.7)",
            px: 1,
            borderRadius: 1,
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            color: "#FFC400",
          }}
        >
          <StarIcon weight="fill" size={14} />
          <Typography variant="caption" fontWeight="bold">
            {media.rating.toFixed(1)}
          </Typography>
        </Box>
      </Box>

      <CardContent sx={{ flexGrow: 1, pb: 1 }}>
        <Typography variant="h6" fontWeight="bold" noWrap>
          {media.titleFa}
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom noWrap>
          {media.titleEn}
        </Typography>

        <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mt: 1, mb: 2 }}>
          {media.genres.slice(0, 2).map((g) => (
            <Chip
              key={g}
              label={g}
              size="small"
              sx={{ height: 20, fontSize: "0.7rem" }}
            />
          ))}
          {media.seasons !== undefined && (
            <Chip
              label={`${media.seasons} فصل`}
              size="small"
              variant="outlined"
              sx={{
                height: 20,
                fontSize: "0.7rem",
                borderColor: "rgba(255,255,255,0.2)",
              }}
            />
          )}
          {media.episodes !== undefined && (
            <Chip
              label={`${media.episodes} قسمت`}
              size="small"
              variant="outlined"
              sx={{
                height: 20,
                fontSize: "0.7rem",
                borderColor: "rgba(255,255,255,0.2)",
              }}
            />
          )}
        </Stack>

        {/* Admin Info */}
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{
            mt: "auto",
            pt: 2,
            borderTop: "1px solid rgba(255,255,255,0.05)",
          }}
        >
          <Avatar src={media.addedBy.avatar} sx={{ width: 24, height: 24 }} />
          <Typography variant="caption" color="text.secondary">
            توسط: <span style={{ color: "#fff" }}>{media.addedBy.name}</span>
          </Typography>
        </Stack>
      </CardContent>

      <CardActions sx={{ justifyContent: "space-between", px: 2, pb: 2 }}>
        <Button size="small" startIcon={<EyeIcon />} color="inherit">
          مشاهده
        </Button>
        <Stack direction="row" spacing={0}>
          {isArchived ? (
            <IconButton
              size="small"
              sx={{ color: "success.main" }}
              onClick={() =>
                changeStatusHandler && changeStatusHandler(media.id, "draft")
              }
              title="بازگردانی"
            >
              <ArrowCounterClockwise />
            </IconButton>
          ) : (
            <IconButton aria-label='ویرایش'
              size="small"
              sx={{ color: "#00F0FF" }}
              onClick={() => editHandler && editHandler(media.id)}
            >
              <PencilSimpleIcon />
            </IconButton>
          )}
          <IconButton aria-label='حذف'
            size="small"
            sx={{ color: "#FF1744" }}
            onClick={() => deleteHandler(media.id)}
            title={isArchived ? "حذف دائمی" : "آرشیو"}
          >
            <TrashIcon />
          </IconButton>
        </Stack>
      </CardActions>
    </Card>
  );
}

export default CustomCardContent;
