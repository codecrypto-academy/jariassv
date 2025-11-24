import type { Metadata } from 'next'
import './globals.css'
import Layout from '@/components/Layout'
import { Web3Provider } from '@/contexts/Web3Context'
import { StreamsProvider } from '@/contexts/StreamsContext'
import { TransactionProvider } from '@/contexts/TransactionContext'
import { ErrorBoundary } from '@/components/ErrorBoundary'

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
      <body>
        <ErrorBoundary>
          <Web3Provider>
            <TransactionProvider>
              <StreamsProvider>
                <Layout>{children}</Layout>
              </StreamsProvider>
            </TransactionProvider>
          </Web3Provider>
        </ErrorBoundary>
      </body>
    </html>
  )
}

