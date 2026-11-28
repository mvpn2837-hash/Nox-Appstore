# Nox Store

Dedicated, installable application storefront (PWA) ready for GitHub and Netlify deployment.

## Features

- **Application Catalog (`public/apps.json`)**: Search, category filtering, sorting, star ratings, download counters, and deep-link sharing (`?app=lumio`).
- **Owner Publish Panel**: Click the **Nox Store** logo in the header and enter your Owner Access password to add new apps (supports Google Drive APK links and GitHub Releases direct APK links), manage upload history, and delete entries.
- **GitHub + Netlify Live Sync**: Push your updated `public/apps.json` directly from the Owner Drawer using the GitHub Contents API, or download `apps.json` and upload it manually to GitHub so Netlify automatically redeploys for all visitors.
- **Installable Web App (PWA)**: Includes Web App Manifest, Service Worker with offline caching, 192px/512px/maskable PNG icons, Apple touch icon, and an in-app **Install App** prompt.

## Deploy on Netlify from GitHub

1. Push this project to a GitHub repository.
2. In Netlify, choose **Add new site → Import an existing project → GitHub** and select your repository.
3. Netlify reads `netlify.toml` automatically:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
4. Open your live Netlify HTTPS link on mobile or desktop and click **Install App** to install Nox Store as a standalone application.
