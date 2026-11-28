"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [dark, setDark] = useState(true);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("jt-theme", next ? "dark" : "light");
    } catch {
      // abaikan jika localStorage tidak tersedia
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="btn btn-ghost h-10 w-10 !px-0"
      title={dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
      aria-label={dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
