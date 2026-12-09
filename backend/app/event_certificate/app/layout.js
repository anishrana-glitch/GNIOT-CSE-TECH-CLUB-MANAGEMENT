import "./globals.css";

export const metadata = {
  title: "Campus Certificate Desk",
  description: "Manage college events, attendance, and verifiable participation certificates.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
