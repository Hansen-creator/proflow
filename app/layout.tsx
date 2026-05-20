import { AuthProvider } from "@/context/AuthContext";
import "./globals.css";

export const metadata = {
  title: "ProFlow Dashboard",
  description: "Productivity dashboard built with Next.js and Firebase",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-100 text-gray-900">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}