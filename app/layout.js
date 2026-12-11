import { Atkinson_Hyperlegible_Next, Literata } from "next/font/google";
import "./globals.css";

const body = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-body", adjustFontFallback: false });
const display = Literata({ subsets: ["latin"], variable: "--font-display" });

export const metadata = {
  title: "Practice Room",
  description: "Practise speaking your answers out loud and get honest feedback.",
  applicationName: "Practice Room",
  appleWebApp: { title: "Practice Room", statusBarStyle: "default" },
};

export const viewport = { themeColor: "#f7f6f3" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
