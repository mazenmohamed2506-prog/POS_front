# ========================================================
# Multi-Stage Dockerfile for Vue 3 Frontend (Vite)
# ========================================================

# --------------------------------------------------------
# Stage 1: Build Stage with Node.js
# --------------------------------------------------------
FROM node:20-alpine AS build
WORKDIR /app

# Copy dependency manifests first for Docker layer caching
COPY package*.json ./
RUN npm ci

# Copy full frontend source code
COPY . .

# Pass build-time environment variables for Vite
ARG VITE_API_URL
ENV VITE_API_URL=${VITE_API_URL}

# Build production bundle (generates /app/dist)
RUN npm run build

# --------------------------------------------------------
# Stage 2: Production Web Server with Nginx Alpine
# --------------------------------------------------------
FROM nginx:alpine AS final

# Clean default nginx HTML directory
RUN rm -rf /usr/share/nginx/html/*

# Copy built static files from build stage
COPY --from=build /app/dist /usr/share/nginx/html

# Copy custom Nginx configuration with Vue Router SPA support
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose HTTP port
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
