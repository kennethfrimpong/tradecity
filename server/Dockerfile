FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY rooms.mjs protocol.mjs loadtest.mjs walker.mjs ./
USER node
ENV NODE_ENV=production PORT=2567
EXPOSE 2567
CMD ["node", "--max-old-space-size=192", "rooms.mjs"]
