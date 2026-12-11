import { create } from "zustand";

interface AlertState {
  isOpen: boolean;
  title: string;
  message: string;
  type: "success" | "error" | "warning" | "info";
  onConfirm?: () => void;
}

interface UIStore {
  isLoading: boolean;
  setLoading: (loading: boolean) => void;
  alert: AlertState;
  showAlert: (
    title: string,
    message: string,
    type?: AlertState["type"],
    onConfirm?: () => void
  ) => void;
  closeAlert: () => void;
}

export const useUIStore = create<UIStore>((set) => ({
  isLoading: false,
  setLoading: (loading) => set({ isLoading: loading }),
  alert: {
    isOpen: false,
    title: "",
    message: "",
    type: "info",
  },
  showAlert: (title, message, type = "info", onConfirm) =>
    set({
      alert: {
        isOpen: true,
        title,
        message,
        type,
        onConfirm,
      },
    }),
  closeAlert: () =>
    set((state) => ({
      alert: { ...state.alert, isOpen: false },
    })),
}));
