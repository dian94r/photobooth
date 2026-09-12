import React from 'react';

export const metadata = {
  title: 'Photobooth Platform v2.0',
  description: 'Enterprise Photobooth Management Platform & Local Agent',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
