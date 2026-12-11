// --- Helper Functions ---
export const getStatusColor = (status: string) => {
  switch (status) {
    case "published":
      return "success";
    case "pending":
      return "warning";
    case "draft":
      return "default";
    case "archived":
      return "error";
    default:
      return "default";
  }
};

export const getStatusLabel = (status: string) => {
  switch (status) {
    case "published":
      return "منتشر شده";
    case "pending":
      return "بررسی";
    case "draft":
      return "پیش‌نویس";
    case "archived":
      return "آرشیو شده";
    default:
      return "ناشناخته";
  }
};
