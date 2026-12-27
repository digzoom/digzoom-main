import { capturePaidEmailLink } from "./lib/paid-email-link"

// No analytics or application dependency loads before URL sanitization.
try {
  capturePaidEmailLink(window)
  void import("./main.tsx")
} catch {
  const root = document.getElementById("root")
  if (root) root.textContent = "تعذر فتح رابط التسليم بأمان. افتح الرابط مجددًا من بريدك."
}
