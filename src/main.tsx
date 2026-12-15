import React from 'react'
import ReactDOM from 'react-dom/client'
import { AuthGate } from './auth/AuthGate'
import './index.css'
import 'react-quill-new/dist/quill.snow.css'

// Lets the installed app open fast and survive a flaky connection (production only, so development never caches)
const env = (import.meta as any).env
if (env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        void navigator.serviceWorker.register(`${env.BASE_URL}sw.js`).catch(() => undefined)
    })
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
    <React.StrictMode>
        <AuthGate />
    </React.StrictMode>,
)
