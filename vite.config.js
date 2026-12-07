import { defineConfig } from 'vite'

// Vercel מוסיף בזמן הבנייה את מזהה הגרסה (commit) שממנה נבנה האתר.
// אנחנו מעבירים אותו לדף, כדי שיהיה אפשר לראות למטה איזו גרסה חיה כרגע.
const commit = (process.env.VERCEL_GIT_COMMIT_SHA || 'local').slice(0, 7)

export default defineConfig({
  define: {
    __COMMIT__: JSON.stringify(commit),
  },
})
