FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY rooms.mjs loadtest.mjs ./
USER node
ENV NODE_ENV=production PORT=2567
EXPOSE 2567
CMD ["node", "--max-old-space-size=96", "rooms.mjs"]
