import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "µLearn CHN Portal | Admin & Documentation",
  description:
    "Admin and Documentation team portal for managing µLearn CHN events, event posters, custom-subdomain RSVP forms, and chapter data.",
  icons: {
    icon: "https://mulearn.org/favicon.ico",
  },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#1B5FD0",
  width: "device-width",
  initialScale: 1,
};

const themeScript = `
  (function() {
    try {
      var t = localStorage.getItem('theme');
      if (t === 'dark' || t === 'light') {
        document.documentElement.setAttribute('data-theme', t);
      } else {
        document.documentElement.setAttribute('data-theme', 'light');
      }
    } catch (e) {
      document.documentElement.setAttribute('data-theme', 'light');
    }
  })();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
