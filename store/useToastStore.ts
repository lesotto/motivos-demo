"use client";

import { create } from "zustand";

export type ToastVariant = "success" | "error";

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastStore {
  toasts: ToastItem[];
  show: (message: string, variant: ToastVariant) => void;
  dismiss: (id: string) => void;
}

const TOAST_DURATION_MS = 4_000;

export const useToastStore = create<ToastStore>((set, get) => ({
  toasts: [],

  show: (message, variant) => {
    const id = crypto.randomUUID();

    set((state) => ({
      toasts: [...state.toasts, { id, message, variant }],
    }));

    setTimeout(() => {
      get().dismiss(id);
    }, TOAST_DURATION_MS);
  },

  dismiss: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id),
    }));
  },
}));

export const toast = {
  success: (message: string): void => {
    useToastStore.getState().show(message, "success");
  },
  error: (message: string): void => {
    useToastStore.getState().show(message, "error");
  },
};
