import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { PostHogProvider } from '@posthog/react'
import { SupabaseAuthProvider } from '@/hooks/useSupabaseAuth'
import { TRPCProvider } from '@/providers/trpc'
import { AnalyticsProvider } from '@/providers/AnalyticsProvider'
import './i18n/i18n.ts'
import './index.css'
import App from './App.tsx'
import { isPrivatePaidEmailVisit } from './lib/paid-email-link'

const posthogToken = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN
const posthogHost = import.meta.env.VITE_POSTHOG_HOST

if (import.meta.env.DEV && (!posthogToken || !posthogHost)) {
  console.error('VITE_POSTHOG_PROJECT_TOKEN and VITE_POSTHOG_HOST are required to send PostHog events')
}

// Do not mount session replay, analytics, or client error telemetry on an email-link visit.
const privateEmailVisit = isPrivatePaidEmailVisit()
const app = (
  <BrowserRouter>
    <SupabaseAuthProvider>
      <TRPCProvider>
        {privateEmailVisit ? <App /> : <AnalyticsProvider><App /></AnalyticsProvider>}
      </TRPCProvider>
    </SupabaseAuthProvider>
  </BrowserRouter>
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {!privateEmailVisit && posthogToken && posthogHost ? (
      <PostHogProvider apiKey={posthogToken} options={{ api_host: posthogHost, defaults: '2026-08-30' }}>
        {app}
      </PostHogProvider>
    ) : app}
  </StrictMode>,
)
