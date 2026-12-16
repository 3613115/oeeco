# GitHub source for glowtail-accounts only. CLI uploads keep Dockerfile.accounts.
FROM node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS base
WORKDIR /app

FROM base AS checks
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --include=dev --no-audit --no-fund
COPY . .
RUN node --import tsx --input-type=module -e "\
  import {check,settings} from './scripts/game-update/checks.mjs'; \
  import {copyFileSync} from 'node:fs'; \
  const dir = await check('glowtail', 'server', null, settings({},{}), []); \
  copyFileSync(dir + '/server.cjs', 'accounts.cjs');"
# Railway's existing start command calls server.cjs directly, bypassing CMD.
RUN printf "process.env.GLOW_BUILD_ID='%s'\nrequire('./accounts.cjs')\n" "$(sha256sum accounts.cjs | cut -c1-24)" > server.cjs

FROM base
ENV NODE_ENV=production
COPY --from=checks --chown=node:node /app/accounts.cjs /app/server.cjs ./
USER node
CMD ["node", "--max-old-space-size=256", "server.cjs"]
