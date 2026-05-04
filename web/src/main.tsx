import { Buffer } from 'buffer'
import process from 'process'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const g = globalThis as unknown as {
  Buffer: typeof Buffer
  process: typeof process
}
g.Buffer = Buffer
g.process = process

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
