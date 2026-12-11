# Royal Gold By Amjad Jewellers: MERN stack

- **MongoDB**: stores the daily gold rate, products and customer enquiries
- **Express + Node**: REST API in `server/`
- **React (Vite)**: shop website in `client/`

## Run on your computer
1. Install Node.js 18+ and MongoDB (or create a free MongoDB Atlas database and copy its connection string).
2. Server:
   ```
   cd server
   cp .env.example .env      # set MONGO_URI and a long ADMIN_KEY
   npm install
   npm run seed              # optional: sample rate and products
   npm run dev
   ```
3. Client (second terminal):
   ```
   cd client
   npm install
   npm run dev
   ```
   Open http://localhost:5173
4. Admin page: http://localhost:5173/#admin. Sign in with your ADMIN_KEY, update today's gold rate, add and delete product types, add products (optionally with a JPG, PNG, or WebP image up to 5 MB), replace or remove product images, mark products sold out, and read customer enquiries. Types in use by products cannot be deleted. Uploaded images are stored in `server/uploads/`.

## Put it online
```
cd client && npm install && npm run build
cd ../server && npm install && npm start
```
The server serves the built React app and the API together on one port. Host it on Render, Railway or a VPS with an Atlas MongoDB.

## Before going live
- Shop WhatsApp links use the owner’s number configured in `client/src/lib.js`.
- Persist `server/uploads/` on the host or use cloud image storage so uploaded designs survive deployments.
- The site calculates an indicative PKR/tola quote from international gold and USD/PKR feeds. Set `PREMIUM_PERCENT` and `MANUAL_HOURS` in the server environment; a manually entered rate takes priority for that many hours. Use **Use automatic rate** in Admin to clear the manual rate.
- The automatic quote depends on the configured gold and FX providers being reachable. Confirm the final price in the shop.
- The site polls the gold provider every minute, but the provider may publish less often. The ticker uses the provider's update time and marks gold quotes older than ten minutes as delayed.
- Making charges in `client/src/lib.js` are samples. Set your real ones.
- Use a long random `ADMIN_KEY` and serve the site over HTTPS.

## API
| Method | Path | Access |
|---|---|---|
| GET | /api/rate, /api/products | public |
| POST | /api/enquiries | public, rate limited |
| PUT | /api/rate | admin key |
| POST, DELETE | /api/products | admin key |
| GET, PATCH | /api/enquiries | admin key |

Admin routes need the header `x-admin-key`.
