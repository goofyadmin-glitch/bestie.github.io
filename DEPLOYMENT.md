# Deployment Guide

## Render (Recommended - Full Stack)

This app is configured for **one-click deployment** to Render:

1. Go to https://render.com and sign in with GitHub
2. Click "New" → "Blueprint"
3. Connect your repository: `goofyadmin-glitch/bestie`
4. Render will read `render.yaml` and create:
   - PostgreSQL database
   - Web service (backend + frontend together)
5. Click "Apply" and wait for deployment

The app will be live at: `https://bestie-bms.onrender.com`

## Alternative: Separate Frontend/Backend

If you deployed frontend to Netlify:

### Backend on Render/Railway:
1. Create new Web Service
2. Build: `npm run build:prod`
3. Start: `npm start`
4. Add environment variables

### Frontend Environment:
Update the API URL in your Netlify environment to point to your backend.

## Environment Variables Needed

- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Random secret for JWT tokens
- `JWT_EXPIRES_IN` - Token expiration (e.g., "12h")
- `PORT` - Server port (default: 3001)
- `NODE_ENV` - Set to "production"

## Important Notes

⚠️ **Netlify alone won't work** - It's static hosting only. You need a Node.js platform like:
- ✅ Render (easiest - use the render.yaml)
- ✅ Railway
- ✅ Heroku
- ✅ DigitalOcean App Platform
- ✅ Vercel (with Node.js runtime)
