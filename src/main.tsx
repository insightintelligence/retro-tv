import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RetroTV } from './RetroTV'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RetroTV />
  </StrictMode>,
)
