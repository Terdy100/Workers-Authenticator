# Spark Wash Verification System

## 🚀 Deployment Instructions (Vercel)

Vercel is a great choice for hosting this React + Vite project. To get your app live, follow these steps:

### Option 1: GitHub Integration (Recommended)
1.  **Upload this folder to a new GitHub repository.**
2.  Go to **[Vercel](https://vercel.com/)** and click **"Add New"** > **"Project"**.
3.  Connect your GitHub account and select the repository.
4.  Vercel will automatically detect the settings:
    *   **Framework Preset:** Vite
    *   **Build Command:** `npm run build`
    *   **Output Directory:** `dist`
5.  **CRITICAL:** Before clicking "Deploy", expand the **"Environment Variables"** section and add:
    *   `VITE_SUPABASE_URL`: Your Supabase URL
    *   `VITE_SUPABASE_ANON_KEY`: Your Supabase Anon Key
6.  Click **"Deploy"**.

### Option 2: Vercel CLI (Manual)
If you have the Vercel CLI installed:
1.  Open your terminal in this folder.
2.  Run `vercel`.
3.  Follow the prompts to link your account and deploy.
4.  Add your environment variables in the Vercel dashboard after the first deploy.

## 🛠️ Features
- **Direct Links:** Use `?role=inspector` or `?role=worker` in the URL to skip the landing page.
- **Real-time Verification:** Powered by Supabase.
- **QR Scanning:** Built-in camera support.
