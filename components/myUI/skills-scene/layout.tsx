import type { Metadata } from "next";
import { Ubuntu, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import SmoothScroll from "@/components/myUI/SmoothScroll";
import { MagneticCursor } from "@/components/ui/magnetic-cursor";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

const ubuntu = Ubuntu({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Mohammad Mehdi Aghelan — Frontend Developer",
  description:
    "Portfolio of Mohammad Mehdi Aghelan, a Frontend Developer building modern, interactive web experiences.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full",
        "antialiased",
        "font-sans dark",
        geist.variable,
        geistMono.variable,
      )}
    >
      <body className={`min-h-full flex flex-col ${ubuntu.className}`}>
        <SmoothScroll />
        <MagneticCursor
          magneticFactor={0.35}
          hoverPadding={8}
          cursorSize={23}
          blendMode="exclusion"
          contrastBoost={1}
        >
          <main>{children}</main>
        </MagneticCursor>
      </body>
    </html>
  );
}
