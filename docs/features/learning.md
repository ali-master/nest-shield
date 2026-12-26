# Adaptive intelligence

Medium priority.

## Automatic Baseline Learning

Feed `baselines.observe(routeTemplate, requests)` once per equal-length interval, including zeros. Welford updates return the population mean and standard deviation without storing observations. Use route templates, exclude incident windows and restart learning after permanent traffic shifts. New routes beyond capacity reject.

## Seasonal Traffic Policies

Feed hourly counts to `learn(route, utcMillis, count)`. Retrieve a candidate with `limit(route, at, fallback)`. After warmup, hour-of-week overrides weekday and hour-of-day. Each bucket uses mean plus one deviation rounded up. Reserve up to 199 buckets per route. Clamp suggestions to deployment capacity.

## Automatic Policy Recommendations

Pass an ordinary traffic summary to `recommendLimit(baseline, 10, 500)`. The first 29 samples yield no suggestion by default. The heuristic rounds mean plus two standard deviations up and applies operator bounds. A constrained result signals insufficient headroom. Simulate on held-out traffic before publishing.

## Anomaly-Driven Protection

Keep one `new AnomalyResponse(0.9, 20, 60000)` per trusted route. Call observe with a normalized detector score and read `limit(normal)` before admission. High scores renew the temporary cap. It can only lower the effective limit and expires automatically. Tune the threshold in shadow traffic first.

## Model Drift Detection

Compare two independent labeled windows with `detectorDrift(reference, recent, 0.1)`. True indicates a correct prediction, false an error. A ten percentage point increase flags degradation. Each window needs 30 samples by default. Control for label changes and class imbalance before retraining.

## Feedback-Based Tuning

Supply one authenticated review per operator to `tuneRecommendation(limit, reviews, floor, ceiling)`. A strict rating requests more capacity and loose requests less. The net share adjusts the candidate by up to ten percent before integer rounding and clamping. Empty or balanced reviews leave it unchanged. Apply through the normal approval process.
