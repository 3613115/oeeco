# Build only from the isolated output of node scripts/glowtail/build.mjs --railway
FROM node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8
WORKDIR /app
ENV NODE_ENV=production
COPY --chown=node:node server.cjs ./
COPY --chown=node:node glowtail/ ./glowtail/
USER node
CMD ["node", "--max-old-space-size=256", "server.cjs"]
