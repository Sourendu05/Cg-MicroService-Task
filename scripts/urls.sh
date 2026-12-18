#!/usr/bin/env bash
# Prints the public address (AWS load balancer) of every service.
kubectl get svc -n focusquest -o custom-columns='SERVICE:.metadata.name,ADDRESS:.status.loadBalancer.ingress[0].hostname'
FE=$(kubectl get svc frontend -n focusquest -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')
if [ -n "$FE" ]; then echo; echo "Open the app:  http://$FE"; else echo; echo "frontend address not ready yet - wait a minute and run again."; fi
