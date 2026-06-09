"use client";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/app/theme-provider";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();

  return (
    <button
      onClick={toggle}
      title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      style={{
        background: "var(--raised)",
        border: "1px solid var(--border-dim)",
        borderRadius: 8,
        padding: "7px 9px",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: theme === "dark" ? "var(--gold-soft)" : "var(--gold)",
        transition: "background 0.2s, border-color 0.2s, color 0.2s",
        flexShrink: 0,
      }}>
      {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
    </button>
  );
}
