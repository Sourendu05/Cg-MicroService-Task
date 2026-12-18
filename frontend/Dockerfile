# Start from a small official Node.js image (Linux, ~50 MB)
FROM node:24-alpine
# All following commands run inside /app in the container
WORKDIR /app
COPY package.json server.js ./
COPY public ./public
# Documentation only: the app listens on 3000
EXPOSE 3000
# Do not run as root inside the container
USER node
CMD ["node", "server.js"]
