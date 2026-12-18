# FocusQuest: 13 microservices on AWS EKS

A gamified focus timer built from 13 small Node.js microservices. Each has its own Dockerfile, Docker image, Kubernetes Deployment and LoadBalancer Service, and all run on an AWS EKS cluster.

- **Full beginner course, architecture, commands and demo script:** [GUIDE.md](GUIDE.md)
- **Try it on one machine (needs Node.js):** `bash scripts/run-local.sh`, then open http://localhost:3000
- **Test it:** `bash scripts/smoke-test.sh http://localhost:3000`
- **Deploy to Kubernetes:** `kubectl apply -f k8s/` (change `sourendu05` in `k8s/*.yaml` to your own Docker Hub user after building with `scripts/build-push.sh`)
