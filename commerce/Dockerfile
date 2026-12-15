FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY migrations ./migrations
COPY src ./src
COPY scripts ./scripts
RUN mkdir -p /app/uploads && chown node:node /app/uploads
# An archive built with umask 077 can carry owner-only source files.
# Normalise only build inputs and verify access as the runtime user.
RUN chmod -R a+rX package.json package-lock.json src migrations scripts
USER node
RUN test -r package.json && node --check src/server.ts
ENV HOST=0.0.0.0 PORT=8787 UPLOADS_DIR=/app/uploads
EXPOSE 8787
CMD ["node", "src/server.ts"]
