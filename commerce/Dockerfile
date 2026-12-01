FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY migrations ./migrations
COPY src ./src
COPY scripts ./scripts
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
ENV HOST=0.0.0.0 PORT=8787 UPLOADS_DIR=/app/uploads
EXPOSE 8787
CMD ["node", "src/server.ts"]
