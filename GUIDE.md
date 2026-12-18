# FocusQuest: the complete beginner course

This guide explains **everything** in this project from zero: what was built, every file, every command, and how to show it to your trainer.

Read it in order. Each part builds on the one before.

| Part | What you learn |
|---|---|
| [1. The big picture](#1-the-big-picture) | What the app is and why it is split into 13 pieces |
| [2. Words you must know](#2-words-you-must-know) | Docker, Kubernetes, EKS, pod, service... in plain words |
| [3. How one click travels](#3-how-one-click-travels-through-the-system) | The path of a request through the services |
| [4. Every file explained](#4-every-file-explained) | Code, Dockerfile, YAML, scripts: line by line |
| [5. The workflow: from code to cloud](#5-the-workflow-from-code-to-cloud) | Each step and command we ran, and why |
| [6. Your setup right now](#6-your-setup-right-now) | Server, cluster, region, addresses |
| [7. Command cheat sheet](#7-command-cheat-sheet) | The commands you will actually use |
| [8. The demo for your trainer](#8-the-demo-for-your-trainer) | A 10-minute script to follow |
| [9. Questions your trainer may ask](#9-questions-your-trainer-may-ask) | With simple answers |
| [10. Troubleshooting](#10-troubleshooting) | What to do when something breaks |
| [11. Cleanup and rebuilding](#11-cleanup-and-rebuilding) | Stop the billing; build it all again if needed |
| [12. What the audit changed](#12-what-the-audit-changed) | Fixes made during the final review |

---

## 1. The big picture

### The assignment

> Build an application with **at least 12 microservices**. Each one needs its **own Dockerfile and Docker image**, its own **Kubernetes deployment YAML**, and **LoadBalancer exposure**. Everything must run on an **AWS EKS cluster**.

### What we built: FocusQuest

FocusQuest is a **focus timer that feels like a game**:

1. You pick a username.
2. You say how you feel (mood 1 to 5). The app suggests how long to focus (10 to 45 minutes).
3. You finish a focus session. The app then gives you **XP points**, raises your **level**, counts your **daily streak**, unlocks **badges**, sends you **notifications** and puts you on a **leaderboard**.
4. You can also keep a small **to-do list**.

### Why split it into 13 small programs?

Imagine a restaurant. One person *could* take orders, cook, wash dishes and handle payments. But if that person gets sick, the whole restaurant stops. A real restaurant has a waiter, a cook, a cashier... each does **one job**. If the cashier is away, people can still eat.

**Microservices** are the same idea for software: many small programs, each doing one job, talking to each other over the network (HTTP). That is exactly what this project shows.

### The 13 services

| # | Service | Its one job | Who it talks to |
|---|---|---|---|
| 1 | `frontend` | Gives the web page to your browser; forwards the page's data requests to the gateway | api-gateway |
| 2 | `api-gateway` | The "reception desk": sends each request to the right service | all 11 below |
| 3 | `user-service` | Creates players (usernames) | nobody |
| 4 | `task-service` | Each player's to-do list | nobody |
| 5 | `mood-service` | Remembers your mood, suggests minutes (mood 1 → 10 min ... mood 5 → 45 min) | nobody |
| 6 | `focus-service` | Records finished sessions and **hands out the rewards** (the "brain") | xp, streak, badge, notification |
| 7 | `xp-service` | Points and levels: 2 XP per minute, every 100 XP = next level | nobody |
| 8 | `streak-service` | Counts days in a row you focused | nobody |
| 9 | `badge-service` | Checks 5 badge rules and awards badges | nobody |
| 10 | `quote-service` | Gives a random motivational quote | nobody |
| 11 | `notification-service` | Each player's message inbox | nobody |
| 12 | `leaderboard-service` | Top 10 players by XP | xp-service |
| 13 | `analytics-service` | Collects your numbers from 6 services into one summary | focus, xp, streak, badge, task, mood |

### The picture

```
   Your browser
        |
        |  http://<frontend address>          (public, on the internet)
        v
 [AWS Load Balancer] --> frontend
                            |
                            |  /api/...       (private, inside the cluster)
                            v
                       api-gateway
                            |
   +--------+--------+------+------+--------+--------+--------+--------+--------+--------+
   |        |        |      |      |        |        |        |        |        |        |
 users    tasks    mood   focus    xp    streak   badges   quote  notifications leaderboard analytics
                            |
             "session finished" makes focus-service call:
               1. xp-service            -> add points, get level
               2. streak-service        -> update the daily streak
               3. badge-service         -> any new badges?
               4. notification-service  -> leave messages in the inbox
```

Every one of the 13 boxes ALSO has its own AWS load balancer (its own public address), because the assignment requires it. The browser only *needs* the frontend's address. The other 12 addresses are there to prove each service is exposed, and you can test each one directly.

---

## 2. Words you must know

| Word | Plain meaning | Everyday comparison |
|---|---|---|
| **Microservice** | A small program that does one job and talks over HTTP | One worker in a restaurant |
| **HTTP / API** | The way programs ask each other for things over the network ("GET me the quote", "POST this new task") | Ordering at a counter |
| **JSON** | The text format the services use to send data, e.g. `{"xp": 90, "level": 1}` | A filled-in form |
| **Port** | A numbered "door" on a computer. Our programs listen on door **3000** | Room numbers in a building |
| **Docker image** | A packed box with your code + Node.js + everything needed to run it | A sealed lunch box |
| **Container** | A running copy of an image | Opening and eating that lunch |
| **Dockerfile** | The recipe that tells Docker how to pack the image | The recipe card |
| **Docker Hub** | A website that stores images so other computers can download them | A shared fridge |
| **Tag** | A version label on an image, e.g. `:v2` | "Batch 2" written on the box |
| **Kubernetes (K8s)** | Software that runs containers on many machines, restarts them if they crash, and connects them | A restaurant manager |
| **Cluster** | A group of machines that Kubernetes manages together | The whole restaurant |
| **Node** | One machine (an EC2 server) in the cluster. We have 2 | One kitchen |
| **Pod** | The smallest thing K8s runs: here, one container | One cook at a station |
| **Deployment** | A rule: "always keep 1 pod of xp-service running". If it dies, K8s makes a new one | "There must always be a cook at the grill" |
| **Service** | A fixed name and address for a set of pods. Pods come and go; the Service name stays | The station's name ("Grill") |
| **LoadBalancer (Service type)** | Same as a Service, plus AWS creates a **public address** on the internet for it | A door to the street |
| **Namespace** | A folder inside the cluster to keep things tidy. Ours is `focusquest` | A section of the restaurant |
| **Label / selector** | Name tags. A Service finds its pods by the tag `app: xp-service` | Uniforms with names |
| **Probe** | A health check: K8s keeps calling `/health`. **Readiness**: "can you take customers yet?" **Liveness**: "are you frozen? then I'll restart you" | The manager asking "are you OK?" |
| **Cluster DNS** | Inside the cluster, the name `http://xp-service` automatically reaches the xp-service pod | Shouting "Grill!" and the right cook answers |
| **AWS** | Amazon's cloud: you rent computers and services | Renting a building |
| **EC2** | A rented virtual computer on AWS. Your Ubuntu server is one | A rented room |
| **EKS** | AWS's ready-made Kubernetes. AWS runs the "brain" (control plane), you get worker nodes | A manager provided by the landlord |
| **Region** | Where in the world the AWS computers are. Our cluster: **ap-southeast-1 (Singapore)** | City |
| **eksctl** | A tool that creates an EKS cluster with one command | A builder who sets up the restaurant |
| **kubectl** | The tool you use to talk to Kubernetes ("apply this", "show pods") | Your phone to the manager |
| **AWS CLI (`aws`)** | Tool to talk to AWS from the terminal | |
| **YAML** | The text format Kubernetes files are written in (indentation matters!) | A neat list |
| **SSH** | A secure way to type commands on a remote computer | Remote control |

---

## 3. How one click travels through the system

You click **"Demo: log now"** after choosing mood 5 (45 minutes). Here is everything that happens:

1. Your **browser** sends `POST /api/focus/complete` with `{"user":"you","minutes":45}` to the **frontend's** public address.
2. The AWS **load balancer** passes it to the **frontend** pod (port 80 → port 3000).
3. **frontend** sees the path starts with `/api/`, so it forwards the request to `http://api-gateway`.
4. **api-gateway** reads the word after `/api/` (`focus`) and forwards it to `http://focus-service/focus/complete`.
5. **focus-service** saves the session, then calls, one after another:
   - **xp-service**: "add 90 points" (45 min × 2) → answers "XP 90, level 1"
   - **streak-service**: "user focused today" → answers "streak 1"
   - **badge-service**: "1 session, 45 minutes, streak 1, level 1: any new badges?" → answers "First Focus!"
   - **notification-service**: "Focused 45 min: +90 XP" and "New badge unlocked: First Focus"
6. The answer travels back the same way to your browser, which shows "+90 XP, new badge: First Focus".
7. Every 5 seconds the page refreshes its numbers. It asks **analytics-service**, which asks 6 services at once and merges their answers into one summary. It also asks the **leaderboard**, your **notifications**, and the gateway's **/api/services** health check (the green dots).

How do services find each other? By **name**. In Kubernetes, a Service called `xp-service` can be reached at `http://xp-service` from any pod. Nobody needs to know IP addresses.

---

## 4. Every file explained

### The folder

```
focusquest/
├── GUIDE.md                     <- this course
├── .gitattributes               <- keeps Linux line endings if you push to GitHub from Windows
├── frontend/
│   ├── server.js                <- serves the page; forwards /api/* to the gateway
│   ├── public/index.html        <- the web page (HTML + CSS + JavaScript)
│   ├── package.json             <- name + how to start the program
│   └── Dockerfile               <- recipe for the frontend image
├── services/                    <- 12 folders, each with: server.js, package.json, Dockerfile
│   ├── api-gateway/
│   ├── user-service/   task-service/   mood-service/   focus-service/
│   ├── xp-service/     streak-service/ badge-service/  quote-service/
│   └── notification-service/   leaderboard-service/     analytics-service/
├── k8s/                         <- Kubernetes files
│   ├── 00-namespace.yaml        <- creates the "focusquest" folder in the cluster
│   └── <name>.yaml  (13 files)  <- for each service: a Deployment + a LoadBalancer Service
└── scripts/                     <- helper commands (bash)
    ├── run-local.sh             <- run all 13 on one machine without Docker
    ├── smoke-test.sh            <- 11 automatic checks
    ├── build-push.sh            <- build + upload all 13 images
    └── urls.sh                  <- show the 13 public addresses
```

That is **60 files**. Every service folder has the same 3 files, so once you understand one, you understand all.

### 4.1 A backend service, line by line (`services/xp-service/server.js`)

Every backend service has **the same top part** and **the same bottom part**. Only the middle ("service logic") is different. So learn this one file well.

**Top part: helpers (same in every service)**

```js
const http = require('http');                 // Node.js's built-in web server. No extra packages needed.
const NAME = 'xp-service';
const PORT = process.env.PORT || 3000;        // listen on port 3000 (unless told otherwise)
```

- `send(res, code, data)`: sends a JSON answer with a status code (200 = OK, 201 = created, 400 = your input is wrong, 404 = not found, 502 = another service failed).
- `readBody(req)`: reads the JSON the caller sent.
- `call(base, path, method, data)`: **calls another microservice**. It gives up after 5 seconds, and if the other service is down or answers with an error, it stops with a clear message such as `cannot reach http://xp-service`.
- `route('GET', '/xp/:user', handler)`: says "when someone asks for this path, run this function". `:user` is a placeholder for any name.
- `route('GET', '/health', ...)`: every service answers `/health` with `{"status":"ok"}`. Kubernetes uses this to know the service is alive.

**Middle part: the actual job of xp-service**

```js
const xp = {};                                            // the data, kept in memory: { "sourendu": 90, ... }
const level = (points) => Math.floor(points / 100) + 1;   // 0-99 XP = level 1, 100-199 = level 2 ...

route('POST', '/xp', ...)        // add points to a user, answer with new total and level
route('GET', '/xp/:user', ...)   // one user's XP and level
route('GET', '/xp', ...)         // everyone's XP (the leaderboard uses this)
```

**Bottom part: the tiny web server (same in every service)**

It starts the server on `PORT`, and for each request it finds the matching `route`. If no route matches it answers 404. If the code fails it answers 502 with the error.

**Important design choice: data lives in memory.** It is just a JavaScript object. If the pod restarts, the data is gone. This keeps the project simple (no database to set up). It is also the reason every Deployment runs **only 1 copy** (`replicas: 1`): two copies would each have their own, different data.

### 4.2 What each other service does (the middle parts)

| Service | Endpoints (paths) | Logic in one sentence |
|---|---|---|
| user-service | `POST /users`, `GET /users` | Accepts usernames of 2-20 letters/numbers/`_`, stores them in lower case. |
| task-service | `GET /tasks?user=x`, `POST /tasks`, `POST /tasks/<id>/done` | A list of tasks with a counter for ids. |
| mood-service | `POST /mood`, `GET /mood/<user>` | Mood 1-5 maps to 10/15/25/35/45 minutes plus a tip. Default mood is 3. |
| focus-service | `POST /focus/complete`, `GET /focus/stats/<user>` | Saves the session (1-180 min), then calls xp, streak, badge, notification. |
| streak-service | `POST /streak/hit`, `GET /streak/<user>` | Same day: no change. Next day: +1. A gap: back to 1. Remembers your best. |
| badge-service | `POST /badges/evaluate`, `GET /badges/<user>` | 5 rules: First Focus (1 session), On Fire (3-day streak), Century Club (100 minutes), Marathoner (10 sessions), Level 5. |
| quote-service | `GET /quote` | Picks one of 7 quotes at random. |
| notification-service | `POST /notifications`, `GET /notifications/<user>` | Newest first, keeps the last 20, shows 10. |
| leaderboard-service | `GET /leaderboard` | Asks xp-service for everyone, sorts by XP, top 10. |
| analytics-service | `GET /analytics/<user>` | Asks 6 services **at the same time** (`Promise.all`) and merges the answers. |

### 4.3 The api-gateway (`services/api-gateway/server.js`)

It has a table that maps a word to a service address:

```js
const T = {
  users: process.env.USER_URL || 'http://user-service',
  xp:    process.env.XP_URL   || 'http://xp-service',
  ...
};
```

A request to `/api/xp/sourendu` is forwarded to `http://xp-service/xp/sourendu` (it removes `/api`). Special path: `/api/services` asks all 11 services for `/health` and answers `up`/`down` for each. That powers the green dots on the page.

**Why `process.env.XP_URL || 'http://xp-service'`?** On Kubernetes nothing is set, so the default (the Kubernetes Service name) is used. When running on one machine with `run-local.sh`, the script sets `XP_URL=http://localhost:3004` instead. Same code, two environments.

### 4.4 The frontend (`frontend/server.js` and `frontend/public/index.html`)

- `server.js`: for `/` it sends the web page. For `/api/...` it forwards the request to `http://api-gateway`. **Why forward instead of letting the browser call the gateway directly?** The browser only knows one address (the frontend's). Otherwise the page would need to know the gateway's long AWS address, and browsers block calls to a different address unless extra security headers (CORS) are set up.
- `index.html`: the page itself. It contains the layout (HTML), the colours (CSS) and the behaviour (JavaScript): buttons call functions like `join()`, `setMood()`, `logNow()`, `addTask()`, and `refresh()` updates the numbers every 5 seconds. The `esc()` function makes user text safe to show (so nobody can inject HTML through a task title).

### 4.5 `package.json`

```json
{ "name": "focusquest-xp-service", "version": "1.0.0", "private": true,
  "main": "server.js", "scripts": { "start": "node server.js" } }
```

It is the "ID card" of a Node.js program: its name and how to start it (`npm start`). There is no `dependencies` list because we use no extra packages. That's why the Dockerfile never runs `npm install`.

### 4.6 The Dockerfile (same for every backend)

```dockerfile
# Start from a small official Node.js image (Linux, ~50 MB)
FROM node:24-alpine
# All following commands run inside /app in the container
WORKDIR /app
COPY package.json server.js ./
# Documentation only: the app listens on 3000
EXPOSE 3000
# Do not run as root inside the container
USER node
CMD ["node", "server.js"]
```

| Line | Why |
|---|---|
| `FROM node:24-alpine` | Start from an existing image that already has Node.js 24 on a tiny Linux ("Alpine"). Node 24 is a current long-term-support version. |
| `WORKDIR /app` | Create and use the folder `/app` inside the image. |
| `COPY package.json server.js ./` | Put our two files into `/app`. |
| `EXPOSE 3000` | A note saying "this program uses port 3000". |
| `USER node` | Run as a normal user, not the all-powerful root. Safer. |
| `CMD ["node", "server.js"]` | The command that runs when a container starts. |

The frontend's Dockerfile has one extra line, `COPY public ./public`, to include the web page.

### 4.7 The Kubernetes YAML (`k8s/xp-service.yaml`)

Each file has **two objects**, separated by `---`.

**Part 1: the Deployment ("keep this program running")**

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: xp-service
  namespace: focusquest         # put it in our "folder"
spec:
  replicas: 1                   # run 1 copy (data is in memory, see 4.1)
  selector:
    matchLabels:
      app: xp-service           # "the pods I manage are the ones tagged app=xp-service"
  template:                     # the blueprint for each pod
    metadata:
      labels:
        app: xp-service         # the tag given to each pod
    spec:
      containers:
        - name: xp-service
          image: sourendu05/focusquest-xp-service:v3    # which image to download from Docker Hub
          ports:
            - containerPort: 3000
          readinessProbe:       # "only send traffic once /health answers"
            httpGet: { path: /health, port: 3000 }
          livenessProbe:        # "if /health stops answering, restart the container"
            httpGet: { path: /health, port: 3000 }
          resources:
            requests: { cpu: 25m, memory: 48Mi }    # reserve a little (25m = 2.5% of one CPU)
            limits:   { cpu: 200m, memory: 128Mi }  # never use more than this
```

**Part 2: the Service ("give it a name and a public address")**

```yaml
apiVersion: v1
kind: Service
metadata:
  name: xp-service        # this name becomes the address http://xp-service inside the cluster
  namespace: focusquest
spec:
  type: LoadBalancer      # ask AWS for a public load balancer
  selector:
    app: xp-service       # send traffic to pods with this tag
  ports:
    - port: 80            # the load balancer / Service listens on 80 (normal web port)
      targetPort: 3000    # and passes traffic to the container's port 3000
```

**Why do the resources matter?** Kubernetes uses `requests` to decide which node has room for a pod, and `limits` stop one buggy service from eating the whole machine.

`k8s/00-namespace.yaml` creates the `focusquest` namespace. It starts with `00-` so it sorts first and is created before everything that lives inside it.

### 4.8 The scripts (`scripts/`)

| Script | What it does | When to use |
|---|---|---|
| `run-local.sh` | Starts all 13 programs with plain Node.js on ports 3000-3011 and 8081 and tells each one where the others are (`localhost:<port>`). `run-local.sh stop` stops them. | To test code without Docker or Kubernetes |
| `smoke-test.sh <address>` | Plays a whole user journey through the frontend and checks 11 things (all services up, join, quote, mood, tasks, focus → xp/streak/badges, inbox, leaderboard, analytics). Prints PASS/FAIL. | After every deployment |
| `build-push.sh <user> <tag>` | For each of the 13 folders: `docker build` then `docker push`. | When code changed |
| `urls.sh` | Prints the public address of all 13 services, and the app link. | After deploying |

**Why port 8081 locally?** Another project on the server (robot-shop) uses 8080.

### 4.9 `.gitattributes`

If you put this project on GitHub from Windows, git may convert line endings to the Windows style, which breaks bash scripts on Linux (`$'\r': command not found`). This file tells git to always keep Linux line endings.

---

## 5. The workflow: from code to cloud

This is the full journey the project took. Each step had a reason.

### Step 1: Write the code and test it on one machine

```bash
bash scripts/run-local.sh                       # start 13 programs
bash scripts/smoke-test.sh http://localhost:3000   # 11 checks
bash scripts/run-local.sh stop                  # stop them
```

**Why:** finding bugs here takes seconds. Finding them in the cloud takes much longer.

### Step 2: Prepare the Ubuntu EC2 server

We used an Ubuntu server on AWS (in Tokyo, `ap-northeast-1`) as our "workbench". On it we have Docker, AWS CLI, kubectl, eksctl and Node.js. The AWS CLI is logged in with an IAM user that may create EKS clusters.

```bash
sudo usermod -aG docker ubuntu     # let user "ubuntu" use Docker without sudo (needs re-login)
```

**Why a server and not your laptop?** Everything is Linux, close to AWS, and the setup is the same for everyone.

### Step 3: Build images and upload them to Docker Hub

```bash
docker login -u sourendu05                    # once
bash scripts/build-push.sh sourendu05 v3
```

For each service this runs, for example:

```bash
docker build -t sourendu05/focusquest-xp-service:v3 services/xp-service
docker push sourendu05/focusquest-xp-service:v3
```

- `docker build`: reads the Dockerfile in that folder and creates the image.
- `-t name:tag`: gives the image its name and version.
- `docker push`: uploads it to Docker Hub.

**Why Docker Hub?** The EKS nodes need to download the images from somewhere. The repositories are **public**, so no password is needed to download them.

### Step 4: Create the EKS cluster

```bash
eksctl create cluster --name focusquest --region ap-southeast-1 \
  --nodegroup-name workers --node-type t3.medium --nodes 2 --managed
```

| Part | Meaning |
|---|---|
| `--name focusquest` | Name of the cluster |
| `--region ap-southeast-1` | Singapore |
| `--nodegroup-name workers` | Name of the group of worker machines |
| `--node-type t3.medium` | Each worker has 2 CPUs and 4 GB memory |
| `--nodes 2` | Two workers |
| `--managed` | AWS takes care of the workers' updates |

It takes 15-25 minutes. In the background eksctl creates two **CloudFormation stacks** (AWS's "build plans"): one for the network and control plane, one for the workers. It also sets up `kubectl` to talk to the new cluster.

**Why `t3.medium` and 2 nodes?** Each AWS machine can only hold a limited number of pods (it depends on its network cards). A `t3.small` holds about 11 pods. We need 13 app pods plus about 8 system pods (21 in total), so they would not fit. Two `t3.medium` hold about 17 each.

### Step 5: Deploy

```bash
kubectl apply -f k8s/
```

`apply` reads every YAML file in the folder and makes the cluster match it: it creates the namespace, 13 Deployments and 13 Services. Kubernetes then downloads the images, starts the pods, and asks AWS for 13 load balancers.

### Step 6: Find the addresses and test

```bash
bash scripts/urls.sh
bash scripts/smoke-test.sh http://<frontend address>
```

A load balancer takes 2-5 minutes to appear, then a few more minutes before its address works.

### Step 7: Update without downtime (we did this twice: v1 → v2 → v3)

After the audit we changed the code. To update:

1. Build and push with a **new tag**: `bash scripts/build-push.sh sourendu05 v3`
2. Change the old tag to `:v3` in the YAML files.
3. `kubectl apply -f k8s/`

Kubernetes then does a **rolling update**: it starts the new pod, waits until its readiness probe passes, and only then removes the old pod. Users never see the app go down. You can see the history with `kubectl rollout history deploy/xp-service -n focusquest` (revision 1 = v1, 2 = v2, 3 = v3).

---

## 6. Your setup right now

| Thing | Value |
|---|---|
| Ubuntu workbench server | `<server-address>` (Tokyo), user `ubuntu`, key file `<your-key>.pem` |
| Project on the server | `~/focusquest` |
| AWS account | a shared training account |
| EKS cluster | `focusquest` in **ap-southeast-1 (Singapore)**, Kubernetes 1.37 |
| Worker nodes | 2 × `t3.medium` |
| Images | `sourendu05/focusquest-<name>:v3` on Docker Hub (public) |
| Pods | 13 app pods in namespace `focusquest`, all on v3 |
| App address | run `bash scripts/urls.sh` (the frontend line) |

**Note:** the server is in Tokyo but the cluster is in Singapore. That is fine: kubectl talks to the cluster over the internet. Always use `--region ap-southeast-1` with eksctl commands for this cluster.

**Also note:** the account is shared. It contains other people's clusters (for example `murali-test-cluster`, `haf-cluster`). **Only ever touch `focusquest`.**

### How to connect to the server

(Your real address and key path are in `MY-SETUP.local.md`, which is not uploaded to GitHub.)

From Windows PowerShell:

```powershell
ssh -i "<path-to-your-key>.pem" ubuntu@<server-address>
```

Then:

```bash
cd ~/focusquest
```

---

## 7. Command cheat sheet

Run these on the server, inside `~/focusquest`.

### See what is running

```bash
kubectl get nodes                                  # the 2 machines
kubectl get pods -n focusquest                     # the 13 pods
kubectl get pods -n focusquest -o wide             # ...and which machine each runs on
kubectl get svc -n focusquest                      # the 13 Services and their public addresses
kubectl get deploy -n focusquest                   # the 13 Deployments
bash scripts/urls.sh                               # addresses, nicely printed
```

`-n focusquest` means "in the focusquest namespace". Without it, kubectl looks in the `default` namespace and finds nothing.

### Look inside

```bash
kubectl logs deploy/focus-service -n focusquest           # what the program printed
kubectl describe pod <pod-name> -n focusquest             # details + Events (why it fails)
kubectl rollout history deploy/xp-service -n focusquest   # versions of a deployment
```

### Test

```bash
bash scripts/smoke-test.sh http://<frontend address>
curl http://<any-service-address>/health
curl http://<frontend address>/api/services
curl http://<frontend address>/api/leaderboard
```

### Change things

```bash
kubectl apply -f k8s/                                        # make the cluster match the files
kubectl delete pod <pod-name> -n focusquest                  # kill a pod (K8s makes a new one)
kubectl scale deploy/xp-service -n focusquest --replicas=0   # switch a service off
kubectl scale deploy/xp-service -n focusquest --replicas=1   # ...and on again
kubectl rollout restart deploy/xp-service -n focusquest      # restart a service
```

---

## 8. The demo for your trainer

About 10 minutes. Before starting: connect to the server, `cd ~/focusquest`, and open the app address in your browser. Have this guide open.

### Step 1: Explain the idea (1 minute)

Say: *"FocusQuest is a gamified focus timer built from 13 microservices. A frontend and an API gateway, plus 11 backend services, each with one job. Each service has its own Dockerfile, its own image on Docker Hub, its own Kubernetes Deployment, and its own LoadBalancer. It all runs on an EKS cluster in Singapore."* Show the picture in [part 1](#the-picture).

### Step 2: Show the code structure (1 minute)

```bash
ls services
cat services/xp-service/Dockerfile
```

Say: *"Every service has the same three files: server.js, package.json and a Dockerfile. The services use only Node.js's built-in modules, so the images are small and need no npm install."*

### Step 3: Show the Kubernetes files (1 minute)

```bash
ls k8s
cat k8s/xp-service.yaml
```

Point out: `kind: Deployment`, `image:`, the probes, and in the Service: `type: LoadBalancer`, `port: 80`, `targetPort: 3000`.

### Step 4: Show the cluster (2 minutes)

```bash
kubectl get nodes
kubectl get pods -n focusquest -o wide
kubectl get svc -n focusquest
```

Say: *"Two t3.medium worker nodes. 13 pods, all Running, spread over both nodes. 13 Services of type LoadBalancer, each with its own AWS address."*

### Step 5: Use the app (2 minutes)

In the browser:

1. Enter a username → **Start quest**.
2. Click a mood emoji → the timer changes (mood-service).
3. Add a task, mark it done (task-service).
4. Click **Demo: log now**. Explain: *"This one click made focus-service call xp, streak, badge and notification services."* Point at XP, level, streak, the new badge, and the notifications.
5. Point at **System status**: 11 green dots = the gateway's health check of every service.

### Step 6: Prove every service is exposed (1 minute)

```bash
bash scripts/urls.sh
curl http://<quote-service address>/quote
curl http://<xp-service address>/health
```

### Step 7: Show Kubernetes self-healing (1 minute)

```bash
kubectl get pods -n focusquest
kubectl delete pod <the quote-service pod name> -n focusquest
kubectl get pods -n focusquest
```

Say: *"I deleted a pod. The Deployment says there must be 1 copy, so Kubernetes created a new one immediately."* (The new pod has a different name and a small AGE.)

### Step 8: Show what happens when a service fails (1 minute)

```bash
kubectl scale deploy/xp-service -n focusquest --replicas=0
```

In the browser: the **xp** dot turns red within 5 seconds. Click **Demo: log now** → the page shows `Error: cannot reach http://xp-service`. Everything else (quote, tasks, mood) still works. Say: *"One broken service does not take down the whole app, and the error message names the culprit."* Then:

```bash
kubectl scale deploy/xp-service -n focusquest --replicas=1
```

The dot turns green again after a few seconds.

(Note: restarting or scaling a pod clears that service's data, because data is kept in memory. Do this step at the end.)

### Step 9: Show the automatic test and the rolling update history (1 minute)

```bash
bash scripts/smoke-test.sh http://<frontend address>
kubectl rollout history deploy/frontend -n focusquest
```

Say: *"11 end-to-end checks pass. And I updated all services from v1 to v2 to v3 with rolling updates, without downtime."*

### Screenshots to keep for your submission

1. `kubectl get nodes`
2. `kubectl get pods -n focusquest -o wide`
3. `kubectl get svc -n focusquest` (shows 13 LoadBalancers)
4. The app in the browser after a session (XP, badge, green dots)
5. The smoke test with "All checks passed"
6. Docker Hub page listing the 13 `focusquest-*` repositories

---

## 9. Questions your trainer may ask

**What is a microservice and why use them?**
A small program with one job that talks to others over HTTP. Teams can build, deploy, scale and fix each piece separately, and one failing piece doesn't stop the rest (shown in demo step 8).

**How do your services talk to each other?**
Over HTTP with JSON. They find each other by Kubernetes Service name, e.g. `http://xp-service`. Kubernetes' built-in DNS turns that name into the right pod's address.

**What is the difference between a Pod, a Deployment and a Service?**
A Pod is a running container. A Deployment keeps the right number of Pods running and replaces broken ones. A Service gives those Pods one fixed name and address, because Pods' own addresses change when they are recreated.

**What does `type: LoadBalancer` do on EKS?**
AWS automatically creates a load balancer with a public address. Traffic arriving on its port 80 is sent to the pods' port 3000.

**Why port 80 and 3000?**
80 is the normal web port, so users don't type a port number. Inside, the app listens on 3000. `port` is outside and `targetPort` is inside.

**What do readiness and liveness probes do?**
Readiness: don't send traffic until `/health` answers (important during rolling updates). Liveness: if `/health` stops answering, restart the container.

**Why `replicas: 1`?**
Data is kept in memory. Two copies would each hold different data. To scale up, we'd first move the data into a database such as Amazon RDS or DynamoDB.

**Why 13 load balancers? Is that good practice?**
The assignment requires it. In real life you would expose only the frontend (one Ingress with one Application Load Balancer) and keep the backends private with `type: ClusterIP`. That's cheaper and safer.

**What happens if a pod crashes?**
The Deployment notices that fewer than 1 pod is running and starts a new one (demo step 7).

**How do you update a service?**
Build a new image with a new tag, change the tag in the YAML, run `kubectl apply`. Kubernetes performs a rolling update. We went from v1 to v2 to v3 this way.

**Why an API gateway?**
One entry point. The frontend doesn't need to know 11 service addresses, and shared things like the health overview live in one place.

**Why does the frontend forward `/api` calls instead of the browser calling the gateway?**
The browser then talks to only one address. No CORS problems, and the backend addresses can change without touching the page.

**Why Node.js without any packages?**
Simplicity: tiny images, no `npm install`, nothing to update for security. Every service follows the same pattern.

**What does eksctl create?**
CloudFormation stacks containing a VPC (network) with public and private subnets, the EKS control plane, IAM roles, and a managed node group of EC2 machines. It also configures kubectl.

**Why t3.medium?**
The number of pods per node is limited by the machine's network cards. t3.medium allows about 17 pods per node, and we need about 21 pods in total, so 2 nodes are enough. t3.small (about 11) would leave pods stuck in Pending.

**How did you test?**
Locally first, with `run-local.sh` and the 11-check `smoke-test.sh`. Then the same smoke test against EKS, a `/health` check on all 13 load balancers, a failure test (scaling xp-service to 0), and a manual run in the browser.

**What would you improve next?**
A database for persistent data (then more replicas), one Ingress instead of 13 load balancers, a CI/CD pipeline (for example GitHub Actions) to build and deploy automatically, and a HorizontalPodAutoscaler to add pods under load.

---

## 10. Troubleshooting

First step for any problem:

```bash
kubectl get pods -n focusquest
kubectl describe pod <name> -n focusquest     # read "Events" at the bottom
kubectl logs <name> -n focusquest
```

| What you see | Why | Fix |
|---|---|---|
| SSH times out | The server's security group allows SSH only from certain IPs, and your IP changed | AWS Console → EC2 → Security groups → edit the SSH rule to **My IP** |
| `Permission denied (publickey)` | Wrong key or user | User is `ubuntu`, key is the `.pem` file chosen when the server was created |
| `kubectl get pods` shows nothing | Forgot the namespace | Add `-n focusquest` |
| `couldn't get current server API group list` / `localhost:8080 refused` | kubectl doesn't know the cluster | `aws eks update-kubeconfig --region ap-southeast-1 --name focusquest` |
| Pod `ImagePullBackOff` | Wrong image name/tag, or the repo is private | Check `grep image: k8s/*.yaml` and Docker Hub |
| Pod `CrashLoopBackOff` | The program crashes on start | `kubectl logs <pod> -n focusquest --previous` |
| Pod `Pending` | Nodes are full | `kubectl describe pod` → if "Too many pods": `eksctl scale nodegroup --cluster focusquest --region ap-southeast-1 --name workers --nodes 3` |
| Pod Running but `0/1` | `/health` not answering yet | Wait 10 seconds; else check logs |
| Address column empty | AWS is still creating the load balancer | Wait 2-5 minutes; `kubectl describe svc <name> -n focusquest` |
| Browser can't open the address | Load balancer DNS not ready, or you typed `https` | Wait 2-3 minutes; use `http://` |
| Red dot on the page | That service is down | `kubectl get pods -n focusquest`, check that service's logs |
| `docker: permission denied` | Not in the docker group in this session | Log out and SSH in again |
| `bash: $'\r': command not found` | Windows line endings | `sed -i 's/\r$//' scripts/*.sh` |
| XP / tasks disappeared | A pod restarted; memory data is lost | Expected (see 4.1) |

---

## 11. Cleanup and rebuilding

### Cleanup (stops the billing)

The cluster and 13 load balancers cost roughly **$0.50-0.70 per hour** while they exist. When your demo is approved:

```bash
cd ~/focusquest
kubectl delete -f k8s/                      # 1. delete everything we deployed (removes the 13 load balancers)
kubectl get svc -n focusquest               # 2. repeat until it says "No resources found"
eksctl delete cluster --name focusquest --region ap-southeast-1    # 3. delete the cluster (10-15 min)
```

**Order matters.** If you delete the cluster first, the 13 load balancers can be left behind and keep costing money.

Then check in the AWS Console, region **Singapore (ap-southeast-1)**:

- **EC2 → Load Balancers**: none of ours left.
- **CloudFormation**: no `eksctl-focusquest-*` stacks.

Also in region **Tokyo (ap-northeast-1)** → **CloudFormation**: there is a failed, empty stack `eksctl-focusquest-cluster` (status `ROLLBACK_COMPLETE`) from an earlier attempt. It costs nothing, but you can select it and click **Delete**.

Optional: start the other projects on the server again if you need them:

```bash
cd ~/robot-shop && docker compose start
docker start example-container
```

### Rebuilding everything from scratch (if the cluster was deleted)

Creating a cluster takes 15-25 minutes. If your SSH connection drops in the middle, the command stops. So run it **in the background** and write its output to a file:

```bash
cd ~/focusquest
nohup eksctl create cluster --name focusquest --region ap-southeast-1 \
  --nodegroup-name workers --node-type t3.medium --nodes 2 --managed > eks.log 2>&1 &
tail -f eks.log
```

- `nohup ... &` = "keep running even if I disconnect, in the background".
- `> eks.log 2>&1` = save all output to the file `eks.log`.
- `tail -f eks.log` = watch the file live. Press `Ctrl+C` to stop *watching* (the creation continues). Run `tail -f eks.log` again any time, even after reconnecting.

When the log shows `EKS cluster "focusquest" in "ap-southeast-1" region is ready`:

```bash
kubectl get nodes                           # 2 nodes Ready
kubectl apply -f k8s/
kubectl get pods -n focusquest              # wait for 13 Running
bash scripts/urls.sh                        # wait for 13 addresses
bash scripts/smoke-test.sh http://<frontend address>
```

The images are already on Docker Hub, so you don't need to build again.

If `eksctl create` says **`AlreadyExistsException: Stack ... already exists`**: a previous attempt left a stack in that region. Either the cluster already exists (check `eksctl get cluster --region ap-southeast-1`), or delete the failed stack in CloudFormation first.

---

## 12. What the audit changed

During the final review, everything was checked, simplified and tested again. These are the changes:

| Change | Why |
|---|---|
| Service-to-service calls now give up after 5 seconds and report which service failed (`cannot reach http://xp-service`) | Before, a dead service could make requests hang, and errors were confusing (`fetch failed` or a crash). |
| Gateway and frontend forwarding also give up after 10 seconds | Same reason. |
| Dockerfiles moved from Node 20 to **Node 24** | Node 20 stopped receiving security updates in April 2026. |
| Images are now `:v3`; YAML points straight at `sourendu05/...`; removed `imagePullPolicy: Always` | A new tag per release is the clean way to update and makes the rolling update visible. |
| The web page now loads each panel on its own | Before, if one service was down, the whole dashboard froze, including the status dots that should show the problem. |
| focus-service records a session only after the XP and streak were saved | Before, a failed session was still counted, so "Sessions" and "XP" could disagree. |
| Removed unused code: `/focus/sessions`, `/users/<name>`, `toNextLevel`, the streak test-date option | Nothing used them. |
| Removed `docker-compose.yml`, `set-user.sh` and 13 `.dockerignore` files | Not needed. Compose was never used, the username is now fixed, and the Dockerfiles copy only named files. |

**Tests run after the changes:**

- Locally: all 11 smoke-test checks passed. Bad input gives clear 400 errors. A stopped service gives a fast, clear 502.
- On EKS after the rolling update to v3: 13/13 pods Running on v3, all 11 smoke-test checks passed, and all 13 load balancers answered `/health`.
- Failure test on EKS, in a real browser: with xp-service scaled to 0, only the `xp` dot turned red, the rest of the page kept working, a session showed `Error: cannot reach http://xp-service` and was not counted. After scaling back to 1, everything was up again.
- Browser test on the real EKS address: join, mood, task, session, badge, notifications, leaderboard and 11 green dots all worked, with no errors in the browser console.
