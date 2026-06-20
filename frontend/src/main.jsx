import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

function Bootstrap() {
  useEffect(() => {
    // Remove the preloader element once React mounts
    const pre = document.getElementById('preloader')
    if (pre) pre.remove()
  }, [])

  return <App />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Bootstrap />
  </StrictMode>,
)
