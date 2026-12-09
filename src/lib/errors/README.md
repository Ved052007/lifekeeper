# Error handling

Route handlers use `@/lib/api-errors` for HTTP responses and `@/lib/errors/normalize-error` to turn upstream failures into consistent internal errors. Keep request bodies, credentials and private document text out of error responses and logs.

The error dashboard reads from `getErrorRegistry`, `getErrorAnalytics` and `getErrorRouter`. Runtime policy is managed through `@/lib/config/error-config` and its persistence adapter. The administration routes apply their own access checks before modifying policy.

The old unified initialization and integration examples have been retired. Use the existing handler on the route or service you are extending.
