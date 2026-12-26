# Adaptive intelligence

Medium priority.

## Automatic Baseline Learning

Feed `baselines.observe(routeTemplate, requests)` once per equal-length interval, including zeros. Welford updates return the population mean and standard deviation without storing observations. Use route templates, exclude incident windows and restart learning after permanent traffic shifts. New routes beyond capacity reject.
