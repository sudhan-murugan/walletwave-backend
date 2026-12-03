# Container image for the WalletWave API.
#
# Build and run locally (requires Docker):
#   docker build -t walletwave-api .
#   docker run -p 5000:5000 --env-file .env walletwave-api

# Small official Node.js image (Debian, so bcrypt's prebuilt binary works).
FROM node:24-slim

# Prisma's migration engine needs OpenSSL, which the slim image leaves out.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PRISMA_HIDE_UPDATE_MESSAGE=1
WORKDIR /app

# Install dependencies first, in their own layer: Docker reuses this layer on later
# builds as long as these files don't change, which makes rebuilds fast.
# The Prisma schema is needed here because installing runs `prisma generate`.
# --omit=dev skips test tools (Jest etc.), keeping the image small.
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci --omit=dev && npm cache clean --force

# Then the application code (tests, docs and git history are excluded by .dockerignore).
COPY src ./src

# Don't run as root: if the app were ever compromised, the attacker would
# have fewer permissions inside the container.
USER node

# The server reads PORT from the environment (hosting platforms set it).
EXPOSE 5000

# Lets Docker (and some platforms) know whether the app is actually responding.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5000) + '/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Apply any new database migrations, then start the API. Render's free plan has no
# separate "pre-deploy" step, so this runs on every start; it does nothing when the
# database is already up to date. `exec` makes node the main process, so it receives
# stop signals and can shut down gracefully.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node src/server.js"]
