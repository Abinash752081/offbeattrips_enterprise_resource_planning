FROM node:18-alpine
WORKDIR /app

# Copy package and install
COPY package.json package-lock.json* ./
RUN npm ci --only=production || npm install --only=production

# Copy app
COPY . .

ENV NODE_ENV=production
EXPOSE 4000
CMD ["node", "index.js"]
