---
id: "1"
slug: "building-scalable-apis"
title: "Building APIs that actually scale"
excerpt: "Lessons from shipping Spring Boot services under real load — caching, pooling, and ruthless simplicity."
author: "Muhammad Durrab Rehan"
createdAt: "2026-11-27T03:43:34.164Z"
tags: ["Backend", "Spring Boot", "Performance"]
likes: 12
liked: false
published: true
---

# Building APIs that actually scale

Most "scaling problems" are efficiency problems in disguise. Before you add another instance, ask whether a single query should take 500ms.

## The checklist

- Bound your connection pools.
- Index the fields you actually filter on.
- Cache idempotent reads with short TTLs.
- Measure before you optimize.

That list is short on purpose. Each item removes a class of failure that horizontal scaling cannot fix. A second instance doubles your capacity and doubles the pressure on everything shared behind it: the database, the cache, the queue. If the single-instance path is wasteful, you are buying more machines to waste more efficiently.

## Find the slow query first

Instrument the endpoint before touching the schema. A request that spends 480ms waiting on one SQL statement and 20ms in application code will not be fixed by a faster framework. Log statement timings with parameters, then look at the execution plan for the worst offenders. Sequential scans on large tables, missing indexes and N+1 access patterns are the usual suspects, and all three are cheap to confirm.

A simple discipline: for every endpoint you ship, know which query is the longest one it runs. If you cannot answer that, you are guessing about performance.

## Connection pools are a budget

Every application instance holds a pool of connections. The database has a hard limit on how many it can serve well. Multiply pool size by instance count and you get your real concurrency ceiling:

- 4 instances with a pool of 20 each means 80 concurrent database sessions.
- If the database is comfortable at 40, half of those sessions queue or thrash.

Set the pool from the database's capacity divided by expected instance count, not from the default in the starter. Give waits a timeout, so a saturated pool returns a clear error instead of hanging a request thread for a minute. On the JVM, monitor active connections, pending acquires and wait time; those three numbers tell you whether you need a bigger pool or a faster query.

## Index what you filter, not what you feel

Indexes should follow the queries you actually run. A composite index is ordered: a query filtering on the second column alone usually cannot use it. Put equality filters first, range filters last, and check the plan to confirm the index is chosen. Covering indexes that include the selected columns can remove a table lookup entirely.

Indexes are not free. Every write maintains them, and unused indexes are pure cost. Review them periodically against the query log instead of accumulating them permanently.

## Cache reads that are safe to repeat

Caching is a correctness decision before it is a performance decision. Cache reads that are idempotent and tolerate a short window of staleness: profiles, catalog pages, aggregated counts. Do not cache anything where a stale answer causes a wrong action, like a balance check before a payment.

Prefer a cache-aside pattern with an explicit TTL and a clear invalidation trigger on writes. Short TTLs are a feature: they cap how wrong the data can be. Stampede protection (a single recompute per key) matters when a popular entry expires under load.

## Pagination has a cost curve

Offset pagination gets slower as the offset grows, because the database still walks the skipped rows. Keyset pagination - "give me rows after this cursor" - stays fast at any depth and is easy when the sort key is unique. Use offset for small, bounded sets and keyset for feeds, logs and anything a user can scroll for a long time.

## Timeouts, retries and backpressure

A slow dependency should not turn into a slow API. Set connect and read timeouts on every outbound call, shorter than the request timeout you promise clients. Retries need jitter and a budget, or a struggling service gets a retry storm on top of its original problem. Circuit breakers and bulkheads keep one unhealthy dependency from consuming every worker.

Backpressure is the same idea at the edge: reject or queue predictably instead of accepting unbounded work. A fast 429 with a retry hint is friendlier than a request that times out after forty seconds.

## What to watch in production

- p95 and p99 latency per endpoint, not just averages.
- Database connection wait time and slow query count.
- Cache hit ratio and eviction rate.
- Error rate split by status code, with timeouts counted separately.

Dashboards are only useful if they point at a decision. Each of these numbers should map to an action: add an index, shrink a payload, raise a pool, fix a retry loop.

> If your server takes 500ms to resolve a single query, you don't have a database scale problem. You have an efficiency problem.

Ship small, measure, repeat.
