# Builds the page and serves it. Used only by docker-compose.yml, not by Vercel.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build
FROM caddy:2-alpine
COPY --from=build /app/dist /site
