# node:24.15.0-alpine, pinned to the multi-platform OCI index.
FROM node:24.15.0-alpine@sha256:d1b3b4da11eefd5941e7f0b9cf17783fc99d9c6fc34884a665f40a06dbdfc94f

# Take current Alpine fixes and drop the package managers this service never uses.
RUN apk upgrade --no-cache \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /opt/yarn-* \
  && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg

WORKDIR /app

COPY packages/fx-market ./packages/fx-market
COPY packages/fx-fiat ./packages/fx-fiat
COPY packages/fx-policy ./packages/fx-policy
COPY packages/fx-pricing ./packages/fx-pricing
COPY packages/fx-liquidity ./packages/fx-liquidity
COPY packages/fx-monetary ./packages/fx-monetary
COPY packages/sqlite-compat ./packages/sqlite-compat
COPY apps/fx-node ./apps/fx-node

WORKDIR /app/apps/fx-node

ENV FX_NODE_MODE=reference-sandbox
ENV FX_NODE_HOST=0.0.0.0
ENV FX_NODE_PORT=8788
ENV FX_NODE_DATA_DIR=/data

# Run without root. Only the data volume is writable.
RUN mkdir -p /data && chown node:node /data
USER node

VOLUME ["/data"]
EXPOSE 8788

CMD ["node", "src/cli.js"]
