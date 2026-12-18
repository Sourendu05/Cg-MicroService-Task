#!/usr/bin/env bash
# Builds all 13 Docker images and uploads (pushes) them to Docker Hub.
# Usage:  bash scripts/build-push.sh <dockerhub-user> <tag>     e.g.  bash scripts/build-push.sh sourendu05 v2
# Run "docker login" once before using it.
set -e                                     # stop at the first error
DOCKER_USER=${1:?"usage: bash scripts/build-push.sh <dockerhub-user> <tag>"}
TAG=${2:?"usage: bash scripts/build-push.sh <dockerhub-user> <tag>"}
cd "$(dirname "$0")/.."                    # go to the project folder
for dir in services/* frontend; do
  image="$DOCKER_USER/focusquest-$(basename "$dir"):$TAG"
  echo "=== $image ==="
  docker build -t "$image" "$dir"          # build the image from the folder's Dockerfile
  docker push "$image"                     # upload it to Docker Hub
done
echo "All images pushed."
