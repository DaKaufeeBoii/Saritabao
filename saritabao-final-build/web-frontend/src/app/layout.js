import './globals.css';

export const metadata = {
  title: 'Saritabao - Multimodal Kirana Voice AI',
  description: 'Voice-First & Multimodal AI Kirana Commerce powered by Qwen3.8-27B, Groq Whisper, and SQLite',
  icons: {
    icon: '/logo.png',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#1e40af',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <div className="app-root-shell">{children}</div>
      </body>
    </html>
  );
}
