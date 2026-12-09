import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { purgeLegacyMockSnapshot } from './context/AuthContext.jsx'

// Wipe the old mock-data snapshot so it can never be mistaken for a real auth session.
purgeLegacyMockSnapshot();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
