# Build stage: Vite produces static assets, so build with the runner's native
# architecture instead of running npm and the bundler through QEMU for arm64.
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app

# Install build dependencies for native modules
RUN apk add --no-cache python3 make g++

# Use exactly the lock validated by CI, including Alpine/musl native variants.
COPY package.json package-lock.json ./
COPY scripts/ci/native-lock.mjs ./scripts/ci/native-lock.mjs
RUN node scripts/ci/native-lock.mjs \
    && npm ci --include=optional --no-audit --no-fund \
    && node scripts/ci/native-lock.mjs --installed

# Copy source code
COPY . .

# Build argument for API URL (can be overridden at build time)
ARG VITE_API_URL=http://localhost:8080/api
ENV VITE_API_URL=$VITE_API_URL

# Commit shown next to the version
ARG COMMIT_SHA=
ENV COMMIT_SHA=$COMMIT_SHA

# Build the application
RUN npm run build

# Runtime stage with nginx
FROM nginx:alpine AS runtime
WORKDIR /usr/share/nginx/html

# Install curl for healthcheck (nginx:alpine has none by default)
RUN apk add --no-cache curl

# Copy built files from build stage
COPY --from=build /app/dist .

# Copy nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Create entrypoint script to inject runtime environment variables
RUN echo '#!/bin/sh' > /docker-entrypoint.d/40-update-env.sh && \
    echo 'set -e' >> /docker-entrypoint.d/40-update-env.sh && \
    echo '' >> /docker-entrypoint.d/40-update-env.sh && \
    echo '# Create env-config.js with runtime environment variables' >> /docker-entrypoint.d/40-update-env.sh && \
    echo 'cat > /usr/share/nginx/html/env-config.js << EOF' >> /docker-entrypoint.d/40-update-env.sh && \
    echo 'window.ENV = {' >> /docker-entrypoint.d/40-update-env.sh && \
    echo '  VITE_API_URL: "${VITE_API_URL:-http://localhost:8080/api}"' >> /docker-entrypoint.d/40-update-env.sh && \
    echo '};' >> /docker-entrypoint.d/40-update-env.sh && \
    echo 'EOF' >> /docker-entrypoint.d/40-update-env.sh && \
    echo '' >> /docker-entrypoint.d/40-update-env.sh && \
    echo '# Update nginx.conf with API images URL' >> /docker-entrypoint.d/40-update-env.sh && \
    echo 'API_IMAGES_URL="${API_IMAGES_URL:-http://localhost:8082/game-images/}"' >> /docker-entrypoint.d/40-update-env.sh && \
    echo 'sed -i "s|API_IMAGES_URL_PLACEHOLDER|$API_IMAGES_URL|g" /etc/nginx/conf.d/default.conf' >> /docker-entrypoint.d/40-update-env.sh && \
    echo '' >> /docker-entrypoint.d/40-update-env.sh && \
    echo 'echo "Environment configuration updated:"' >> /docker-entrypoint.d/40-update-env.sh && \
    echo 'echo "VITE_API_URL: ${VITE_API_URL}"' >> /docker-entrypoint.d/40-update-env.sh && \
    echo 'echo "API_IMAGES_URL: ${API_IMAGES_URL}"' >> /docker-entrypoint.d/40-update-env.sh && \
    chmod +x /docker-entrypoint.d/40-update-env.sh

# Environment variables for runtime configuration
ENV VITE_API_URL=http://localhost:8080/api
ENV API_IMAGES_URL=http://localhost:8082/game-images/

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
  CMD curl -f http://127.0.0.1/health || exit 1

# Use nginx default entrypoint
CMD ["nginx", "-g", "daemon off;"]
