import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GCC-OS — Banking GCC Transition & SAFe 6.0 Command Center",
  description:
    "Governed Hybrid Multi-Agent Control Plane for Project Meridian — Global Transaction Banking GCC Ramp",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('gcc-os-theme');var m=(t==='light'||t==='dark')?t:'dark';document.documentElement.setAttribute('data-theme',m);document.documentElement.style.colorScheme=m;}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
