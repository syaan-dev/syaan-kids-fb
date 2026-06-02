# ============================================================
# Stage 1: Build Flutter web — mobile-guardian
# ============================================================
FROM ghcr.io/cirruslabs/flutter:stable AS guardian-web-builder

WORKDIR /app/mobile-guardian
COPY mobile-guardian/pubspec.yaml mobile-guardian/pubspec.lock* ./
RUN flutter pub get

COPY mobile-guardian/ .
RUN if [ ! -d web ]; then flutter create . --platforms=web; fi
RUN flutter build web --release


# ============================================================
# Stage 2: Build Flutter web — mobile-teacher
# ============================================================
FROM ghcr.io/cirruslabs/flutter:stable AS teacher-web-builder

WORKDIR /app/mobile-teacher
COPY mobile-teacher/pubspec.yaml mobile-teacher/pubspec.lock* ./
RUN flutter pub get

COPY mobile-teacher/ .
RUN if [ ! -d web ]; then flutter create . --platforms=web; fi
RUN flutter build web --release


# ============================================================
# Stage 3: Build Express API server
# ============================================================
FROM node:20-alpine AS server-builder

WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev --ignore-scripts

# Install dev deps separately just for the TypeScript build
RUN npm ci --ignore-scripts
COPY server/ .
RUN npm run build

# Prune to production deps only
RUN npm prune --omit=dev


# ============================================================
# Stage 4: Build Next.js client
# ============================================================
FROM node:20-alpine AS client-builder

WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci --ignore-scripts

COPY client/ .
# next.config.js rewrites use API_URL at runtime, not build time —
# but Next.js still needs a valid URL during "next build".
ENV API_URL=http://localhost:4000
RUN npm run build

# Prune to production deps only
RUN npm prune --omit=dev


# ============================================================
# Stage 5: Final runtime image
# ============================================================
FROM node:20-alpine

# supervisord to manage all processes
RUN apk add --no-cache supervisor

# Static file server for the Flutter web builds
RUN npm install -g serve

WORKDIR /app

# --- API server ---
COPY --from=server-builder /app/server/dist          ./server/dist
COPY --from=server-builder /app/server/node_modules  ./server/node_modules
COPY --from=server-builder /app/server/package.json  ./server/package.json

# --- Next.js client ---
COPY --from=client-builder /app/client/.next         ./client/.next
COPY --from=client-builder /app/client/public        ./client/public
COPY --from=client-builder /app/client/node_modules  ./client/node_modules
COPY --from=client-builder /app/client/package.json  ./client/package.json
COPY --from=client-builder /app/client/next.config.js ./client/next.config.js

# --- Flutter web builds ---
COPY --from=guardian-web-builder /app/mobile-guardian/build/web ./mobile-guardian-web
COPY --from=teacher-web-builder  /app/mobile-teacher/build/web  ./mobile-teacher-web

# supervisord config
COPY supervisord.conf /etc/supervisord.conf

# Create log directory expected by supervisord
RUN mkdir -p /var/log/supervisor

EXPOSE 3000 4000 8080 8081

CMD ["/usr/bin/supervisord", "-n", "-c", "/etc/supervisord.conf"]
