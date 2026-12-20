---
title: "Istio VirtualServices: Production Basics"
date: 2025-09-03T00:00:00Z
draft: false
---

A canary needs two resources. The `DestinationRule` names each version as a subset. The `VirtualService` splits traffic between the subsets by weight and sets the timeout and retries.

Route by subsets, not by Deployment names.

```yaml
# vs-dr.yaml
apiVersion: networking.istio.io/v1beta1
kind: DestinationRule
metadata:
  name: svc
  namespace: prod
spec:
  host: svc.prod.svc.cluster.local
  subsets:
    - name: v1
      labels:
        version: v1
    - name: v2
      labels:
        version: v2
  trafficPolicy:
    tls:
      mode: ISTIO_MUTUAL
    outlierDetection:
      consecutive5xxErrors: 5
      interval: 5s
      baseEjectionTime: 30s
      maxEjectionPercent: 50
---
apiVersion: networking.istio.io/v1beta1
kind: VirtualService
metadata:
  name: svc
  namespace: prod
spec:
  hosts:
    - api.example.com
  gateways:
    - prod-gateway
  http:
    - match:
        - uri:
            prefix: "/"
      timeout: 3s
      retries:
        attempts: 2
        perTryTimeout: 1s
        retryOn: 5xx,connect-failure,refused-stream,reset
      route:
        - destination:
            host: svc.prod.svc.cluster.local
            subset: v1
            port:
              number: 80
          weight: 90
        - destination:
            host: svc.prod.svc.cluster.local
            subset: v2
            port:
              number: 80
          weight: 10
```

This sends 90% of requests to `v1` and 10% to `v2`. Shift the weights, watch the metrics, then cut over.

During the canary, check that the traffic split roughly matches the weights. Check that each subset matches the pod labels (`version: v1` or `version: v2`) and that mTLS is active.
