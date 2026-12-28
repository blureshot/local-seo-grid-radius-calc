FROM node:20-alpine
LABEL org.opencontainers.image.source="https://github.com/blureshot/local-seo-grid-radius-calc" \
      org.opencontainers.image.description="Evenly spaced coordinate grid around a center point for local rank tracking, CSV and GeoJSON. Offline CLI." \
      org.opencontainers.image.licenses="MIT"
WORKDIR /app
COPY package.json LICENSE ./
COPY grid.js ./
COPY bin ./bin
USER node
ENTRYPOINT ["node", "/app/bin/geo-grid.js"]
CMD ["--help"]
