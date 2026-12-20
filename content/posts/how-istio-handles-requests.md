---
title: "How Istio handles an order request"
date: 2025-08-12T00:30:00-07:00
draft: false
---

A customer sends `POST /orders` to `api.mystore.com`. Which version takes the order? What happens when it calls inventory?

```text
Client
  |
  v
Ingress gateway (Envoy applies the /orders route)
  |
  +-- 90% --> order-service ----+
  +-- 10% --> order-service-v2 -+
                               |
                  +------------+
                  |
                  v
       outbound Envoy on the orders pod
                  |
                  v
       inbound Envoy on the inventory pod
                  |
                  v
           inventory-service
```

The gateway reads routing rules supplied by Istiod. A `VirtualService` describes those rules. The packet never travels to a `VirtualService` or to Istiod.

This example uses sidecars. Follow one request down the 90% branch. The gateway picks an endpoint for `order-service`. The app accepts the order and makes a second request to `inventory-service`. That second call has its own routing policy and its own chance to time out.

Try the [weighted routing lab](/posts/multi-region-series-part-7-cd/) with the echo service, where each response shows its version. There are smaller exercises in [Istio by Example](https://istiobyexample.midflight.dev/).

## At the gateway

```yaml
apiVersion: networking.istio.io/v1beta1
kind: Gateway
metadata:
  name: ecommerce-gateway
spec:
  selector:
    istio: ingressgateway
  servers:
  - port:
      number: 80
      name: http
      protocol: HTTP
    hosts:
    - api.mystore.com
```

This gateway listens for HTTP on port 80. The host must match `api.mystore.com`. If the request gets that far, Envoy can look for the matching route. This example has no TLS listener at the edge.

## Which version?

```yaml
apiVersion: networking.istio.io/v1beta1
kind: VirtualService
metadata:
  name: order-service-vs
spec:
  hosts:
  - api.mystore.com
  gateways:
  - ecommerce-gateway
  http:
  - match:
    - uri:
        prefix: "/orders"
    route:
    - destination:
        host: order-service
        port:
          number: 8080
      weight: 90
    - destination:
        host: order-service-v2
        port:
          number: 8080
      weight: 10
    fault:
      delay:
        percentage:
          value: 0.1
        fixedDelay: 5s
```

Requests under `/orders` go to `order-service` 90% of the time and to `order-service-v2` the rest. The `fault` block delays 0.1% of them by five seconds, for testing how callers cope with a slow order.

## Which pod?

A `DestinationRule` tells Envoy how to choose among the `order-service` endpoints. This one picks the least busy.

```yaml
apiVersion: networking.istio.io/v1beta1
kind: DestinationRule
metadata:
  name: order-service-dr
spec:
  host: order-service
  trafficPolicy:
    loadBalancer:
      simple: LEAST_CONN
```

## The call to inventory

The order app calls `inventory-service`. The Envoy sidecar on the orders pod intercepts the outbound request. It already has the list of inventory endpoints, which Istiod builds from Kubernetes service discovery. It applies any `DestinationRule` for that host and picks a healthy endpoint.

Both sidecars authenticate with certificates issued by Istiod, and the traffic between them is encrypted. Neither app changes. With this policy the inventory sidecar refuses plaintext.

```yaml
apiVersion: security.istio.io/v1beta1
kind: PeerAuthentication
metadata:
  name: strict-mtls
spec:
  mtls:
    mode: STRICT
```

The inventory service gets its own `DestinationRule`. If an endpoint returns three 5xx responses in a row, Envoy takes it out of the pool for 30 seconds.

```yaml
apiVersion: networking.istio.io/v1beta1
kind: DestinationRule
metadata:
  name: inventory-service-dr
spec:
  host: inventory-service
  trafficPolicy:
    outlierDetection:
      consecutive5xxErrors: 3
      interval: 30s
      baseEjectionTime: 30s
```

On the way back, each Envoy records the duration and status code of its hop.
