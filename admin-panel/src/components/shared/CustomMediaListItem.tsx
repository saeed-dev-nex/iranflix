import {
  Avatar,
  Box,
  Chip,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
  Menu,
  MenuItem,
} from "@mui/material";
import type { Film } from "../../types";
import {
  PencilSimpleIcon,
  StarIcon,
  TrashIcon,
  ArrowCounterClockwise,
} from "@phosphor-icons/react";
import { getStatusColor, getStatusLabel } from "../../utils/helperFunctions";
import { useState } from "react";

function CustomMediaListItem({
  media,
  deleteHandler,
  editHandler,
  changeStatusHandler,
  isArchived = false,
}: {
  media: Film;
  deleteHandler: (id: string) => void;
  editHandler: (id: string) => void;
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
    <Paper
      key={media.id}
      sx={{
        display: "flex",
        alignItems: "center",
        p: 2,
        borderRadius: 3,
        bgcolor: "background.paper",
        border: "1px solid rgba(255,255,255,0.05)",
        transition: "all 0.3s ease",
        "&:hover": {
          borderColor: "rgba(0, 240, 255, 0.3)",
          boxShadow: "0 4px 20px rgba(0,0,0,0.4)",
        },
      }}
    >
      {/* Poster */}
      <Avatar
        src={media.poster}
        variant="rounded"
        sx={{ width: 50, height: 75, mr: 3 }}
      />

      {/* Title & Info */}
      <Box sx={{ flexGrow: 1, minWidth: 150 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: "bold" }}>
          {media.titleFa}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {media.titleEn} ({media.year})
        </Typography>
        <Stack
          direction="row"
          spacing={1}
          sx={{ mt: 0.5, display: { xs: "none", sm: "flex" } }}
        >
          {media.genres.map((genre) => (
            <Chip
              key={genre}
              label={genre}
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
      </Box>

      {/* Admin Info (New Column) */}
      <Box
        sx={{
          display: { xs: "none", md: "flex" },
          alignItems: "center",
          gap: 1.5,
          width: 160,
        }}
      >
        <Avatar src={media.addedBy.avatar} sx={{ width: 32, height: 32 }} />
        <Box>
          <Typography variant="caption" display="block" color="text.secondary">
            افزودن توسط
          </Typography>
          <Typography variant="body2">{media.addedBy.name}</Typography>
        </Box>
      </Box>

      {/* Rating & Status */}
      <Box
        sx={{
          display: { xs: "none", lg: "flex" },
          alignItems: "center",
          gap: 3,
          mx: 3,
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={0.5}
          sx={{ color: "#FFC400" }}
        >
          <StarIcon weight="fill" />
          <Typography>{media.rating.toFixed(1)}</Typography>
        </Stack>
        <Chip
          label={getStatusLabel(media.status)}
          color={getStatusColor(media.status)}
          variant="outlined"
          size="small"
          onClick={changeStatusHandler ? handleClick : undefined}
          sx={{ cursor: changeStatusHandler ? "pointer" : "default" }}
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

      {/* Actions */}
      <Stack direction="row" spacing={1} sx={{ ml: 2 }}>
        {isArchived ? (
          <Tooltip title="بازگردانی">
            <IconButton
              size="small"
              onClick={() =>
                changeStatusHandler && changeStatusHandler(media.id, "draft")
              }
              sx={{ color: "success.main", bgcolor: "rgba(0, 255, 0, 0.1)" }}
            >
              <ArrowCounterClockwise size={18} />
            </IconButton>
          </Tooltip>
        ) : (
          <Tooltip title="ویرایش">
            <IconButton aria-label='ویرایش'
              size="small"
              onClick={() => editHandler(media.id)}
              sx={{ color: "#00F0FF", bgcolor: "rgba(0, 240, 255, 0.1)" }}
            >
              <PencilSimpleIcon size={18} />
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title={isArchived ? "حذف دائمی" : "آرشیو"}>
          <IconButton aria-label='حذف'
            size="small"
            onClick={() => deleteHandler(media.id)}
            sx={{ color: "#FF1744", bgcolor: "rgba(255, 23, 68, 0.1)" }}
          >
            <TrashIcon size={18} />
          </IconButton>
        </Tooltip>
      </Stack>
    </Paper>
  );
}

export default CustomMediaListItem;
