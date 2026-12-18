FROM node:22-alpine
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server/venue-verdict.mjs server/admission.mjs server/rooms.mjs server/room-names.mjs server/room-presence.mjs server/room-ops.mjs server/room-analytics.mjs server/room-history.mjs server/voice-pilot.mjs server/protocol.mjs server/loadtest.mjs server/walker.mjs ./
COPY server/street-rides.mjs server/ride-stops.mjs ./
COPY server/park-maze.mjs server/park-maze-board.mjs server/terrace-games.mjs server/table-chairs.mjs server/table-audience.mjs server/park-events.mjs server/recreation-board.mjs server/ranked-board.mjs server/ranked-outbox.mjs server/wall-of-fame.mjs server/hide-seek.mjs ./
COPY src/wura-tables.js /src/
COPY server/wura-service.mjs server/city-cover.json server/arena-matches.mjs ./
COPY src/arena-network.js src/arena-stations.js src/game-directory.js src/arcade-motion.js src/east-field.js src/regatta-motion.js /src/
COPY src/market-walk.js src/city-roads.js src/sports-layout.js src/palm-circuit.js src/sunset-lanes.js /src/
COPY src/accra-brand-catalog.js src/east-business-catalog.js src/east-junction-layout.js src/high-street.js src/mall-layout.js src/mall-wing-layout.js src/niche-collections.js src/garden-layout.js /src/
COPY src/wall-of-fame-data.js src/npc-difficulty.js src/park-ball-physics.js src/park-pool-rules.js src/park-golf-rules.js src/lakeside-golf-rules.js src/dots-rules.js src/ludo-dice-physics.js src/accra-park-layout.js src/seat-fit.js src/recreation-sound.js src/terrace-rules.js src/recreation-layout.js src/park-table-rules.js src/park-event-rules.js src/hide-seek-layout.js src/palm-court-layout.js /src/
COPY server/ride-stops.mjs /server/
RUN printf '{"type":"module"}\n' > /src/package.json && ln -s /app/node_modules /src/node_modules
RUN mkdir /ops && chown node:node /ops
# An archive built with umask 077 can carry owner-only source files.
# Normalise only build inputs and verify access as the runtime user.
RUN chmod -R a+rX package.json package-lock.json *.mjs city-cover.json /src /server
USER node
# Resolve the shared world imports before switching any running rooms.
RUN test -r package.json && node --check rooms.mjs && node --input-type=module -e "await import('/src/mall-layout.js')"
ENV NODE_ENV=production PORT=2567
EXPOSE 2567 2568
CMD ["node", "--max-old-space-size=192", "rooms.mjs"]
