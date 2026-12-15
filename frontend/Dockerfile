FROM node:24-bookworm-slim
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
COPY backend/src/domain/course.types.ts /app/backend/src/domain/course.types.ts
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
