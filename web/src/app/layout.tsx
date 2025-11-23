import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Superfluid EUR Streaming',
  description: 'Aplicación de streaming de dinero en tiempo real con Superfluid',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  )
}

