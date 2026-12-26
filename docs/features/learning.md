# Adaptive intelligence

Medium priority.

## Automatic Baseline Learning

Feed `baselines.observe(routeTemplate, requests)` once per equal-length interval, including zeros. Welford updates return the population mean and standard deviation without storing observations. Use route templates, exclude incident windows and restart learning after permanent traffic shifts. New routes beyond capacity reject.

## Seasonal Traffic Policies

Feed hourly counts to `learn(route, utcMillis, count)`. Retrieve a candidate with `limit(route, at, fallback)`. After warmup, hour-of-week overrides weekday and hour-of-day. Each bucket uses mean plus one deviation rounded up. Reserve up to 199 buckets per route. Clamp suggestions to deployment capacity.
