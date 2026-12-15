import { useEffect, useState } from "react";
import { ThemeContext } from "./theme";

const key = "shiftboard-theme";
function initialTheme() {
  try {
    const stored = localStorage.getItem(key);
    if (stored === "light" || stored === "dark") return stored;
  } catch { /* Storage can be disabled by the browser. */ }
  return "system";
}

export default function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(key, theme); } catch { /* Apply the preference to this page anyway. */ }
  }, [theme]);
  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}
