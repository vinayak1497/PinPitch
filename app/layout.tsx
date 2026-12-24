import { BrandProvider } from "@/lib/home";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/manrope/index.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";
import { Toaster } from "sonner";
import { existsSync } from "node:fs";
export const metadata = {
  title: "PinPitch • Local leads for freelancers",
  description:
    "Find nearby businesses, research opportunities and build personal pitches.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  const brand = ["png", "webp", "jpg", "jpeg", "svg"]
    .map((e) => "/brand." + e)
    .find((n) => existsSync(process.cwd() + "/public" + n));
  return (
    <html lang="en">
      <body>
        <BrandProvider value={brand || "/pinpitch.webp"}>{children}</BrandProvider>
        <Toaster position="bottom-center" richColors />
      </body>
    </html>
  );
}
