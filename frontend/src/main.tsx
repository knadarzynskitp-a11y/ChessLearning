import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import PwaNotice from './components/PwaNotice'
import './index.css'

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <App />
        <PwaNotice />
    </StrictMode>
)
