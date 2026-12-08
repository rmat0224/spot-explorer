import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Spot Explorer",
  description: "地図上でスポットを半径検索するアプリケーション",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
