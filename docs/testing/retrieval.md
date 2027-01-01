# Offline assistant retrieval evaluation

## Summary

After the current-policy fix, all four learned splits executed offline with 42 development, 18 holdout, 16 challenge and 20 previously blind questions. Holdout Recall@5 was .8462 baseline, 1 dense, .9231 lexical, 1 hybrid and 1 reranked. All five reached literal precision 1 and coverage .8125. Previously blind coverage was .7857. Lexical P50/P95 was 3.59/6.04 ms versus 120.15/196.39 ms reranked. Keep the default. No inference about generated answer accuracy, hosted model latency, token usage or cost. The proxy tables and older learned run below are separate measurements.


December 22, 2026 · Node 24.11.0 · Windows · in-memory PGlite. No hosted connections, API tokens or billable requests.

Run after installing dependencies and generating the Prisma client.

```sh
npm run eval:retrieval
npm run eval:retrieval -- --holdout
npm run eval:retrieval -- --challenge
npm run eval:retrieval -- --blind
npm run eval:retrieval -- --details
npm run eval:retrieval -- --scale
```

The [runner](../../scripts/retrieval/evaluate.mjs) seeds 29 synthetic rows. The [development set](../../scripts/retrieval/corpus.mjs) contains 34 answerable questions and 8 negatives. The separate [holdout](../../scripts/retrieval/holdout.mjs) contains 13 answerable questions and 5 negatives. It is loaded only with the holdout flag. Both use the same corpus. Labels were written before scoring. The holdout was replayed after adding the index without fitting parameters to its results. Reserve fresh questions for future tuning cycles.

## Measurement boundaries

- Baseline reproduces ca41deb assistant term expansion and ordering in SQL on the fixture columns. Tags are empty. The newer SQL uses the application lexicalQuery and the tracked 20261222090000 migration. Timing covers candidate IDs, excluding full-row transfer, metadata lookup, chat, network and generation.
- Dense proxy projects tokens onto deterministic 384-dimensional vectors and ranks by cosine with the fixture alias dictionary. It has no learned semantic model. Hybrid uses the application's reciprocal rank fusion with these proxy hits. Reranking uses term coverage when dense matches exist. No cross-encoder or hosted embedding quality was measured.
- Recall, fixed-denominator precision, MRR and binary nDCG at five average over answerable questions by distinct document. Multiple amounts from one document count separately for evidence coverage. Every method uses today's selectPassage and verifyEvidenceSpans. Citation precision counts returned spans containing a labeled literal from the correct document, divided by all spans. Coverage counts recovered labeled facts over all required facts. Abstention is the share of negatives with no selected passage.
- All selected spans passed source verification. Development baseline returned seven archived hits, holdout one. Current methods returned zero ineligible candidates. The runner checks SQL scope, uses prefiltered active inputs for proxy vectors and excludes unavailable documents before citation scoring for every method.
- Numerical questions test retrieval of operands. Scan and table cases start with extracted text. Conflicts require both sources. Outdated cases use an archived policy. Untrusted instructions occur in source text. Arithmetic, OCR, supersession inference, action safety, answer faithfulness and incorrect answer rate remain UNVERIFIED. Token use and provider cost in this isolated run were zero. Production costs are unknown.

## Proxy results

Each split uses five methods. Development has 42 questions, holdout 18, challenge 16 and the previously blind set 20. These sets have now been replayed. Reserve new independent questions for future tuning. The development gate checks lexical recall@5 ≥ .90 and literal coverage ≥ .85. Each split checks lexical abstention and rejects unsupported lexical spans. These limits apply to synthetic fixtures only.

| Split | Method | Recall@5 | P@5 | MRR | nDCG | Inactive | Citation precision | Unsupported rate | Coverage | Abstention | P50 ms | P95 ms |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| development | baseline | 0.8529 | 0.2118 | 0.5623 | 0.6455 | 7 | 1 | 0 | 0.8537 | 1 | 1.2378 | 1.6971 |
| development | denseProxy | 0.6324 | 0.1471 | 0.6324 | 0.6248 | 0 | 1 | 0 | 0.6098 | 1 | 0.0865 | 0.2354 |
| development | lexical | 0.9118 | 0.2235 | 0.9118 | 0.9118 | 0 | 1 | 0 | 0.878 | 1 | 3.0557 | 4.1934 |
| development | hybrid | 0.9118 | 0.2235 | 0.8627 | 0.8753 | 0 | 1 | 0 | 0.878 | 1 | 3.0298 | 3.9094 |
| development | reranked | 0.9118 | 0.2235 | 0.8922 | 0.8971 | 0 | 1 | 0 | 0.878 | 1 | 2.9045 | 3.4293 |
| holdout | baseline | 0.8462 | 0.2 | 0.8462 | 0.8462 | 1 | 1 | 0 | 0.8125 | 1 | 1.6697 | 2.6297 |
| holdout | denseProxy | 0.5769 | 0.1385 | 0.6154 | 0.5856 | 0 | 1 | 0 | 0.625 | 1 | 0.2001 | 0.4206 |
| holdout | lexical | 0.9231 | 0.2154 | 0.9231 | 0.9231 | 0 | 1 | 0 | 0.8125 | 1 | 6.4325 | 12.1563 |
| holdout | hybrid | 0.9231 | 0.2154 | 0.8846 | 0.8947 | 0 | 1 | 0 | 0.8125 | 1 | 6.51 | 32.5372 |
| holdout | reranked | 0.9231 | 0.2154 | 0.8846 | 0.8947 | 0 | 1 | 0 | 0.8125 | 1 | 3.3783 | 8.6813 |
| challenge | baseline | 1 | 0.2 | 0.875 | 0.9077 | 1 | 1 | 0 | 1 | 1 | 1.9486 | 3.171 |
| challenge | denseProxy | 1 | 0.2 | 1 | 1 | 0 | 1 | 0 | 1 | 1 | 0.1926 | 0.3671 |
| challenge | lexical | 1 | 0.2 | 1 | 1 | 0 | 1 | 0 | 1 | 1 | 3.2576 | 4.801 |
| challenge | hybrid | 1 | 0.2 | 1 | 1 | 0 | 1 | 0 | 1 | 1 | 3.3804 | 18.9279 |
| challenge | reranked | 1 | 0.2 | 1 | 1 | 0 | 1 | 0 | 1 | 1 | 3.5527 | 5.6668 |
| blind | baseline | 1 | 0.2333 | 0.7458 | 0.8092 | 4 | 1 | 0 | 0.7857 | 1 | 1.5944 | 2.1931 |
| blind | denseProxy | 1 | 0.2333 | 0.9444 | 0.9583 | 0 | 1 | 0 | 0.7857 | 1 | 0.142 | 0.2224 |
| blind | lexical | 1 | 0.2333 | 1 | 1 | 0 | 1 | 0 | 0.7857 | 1 | 3.836 | 4.862 |
| blind | hybrid | 1 | 0.2333 | 1 | 1 | 0 | 1 | 0 | 0.7857 | 1 | 3.3815 | 4.3362 |
| blind | reranked | 1 | 0.2333 | 1 | 1 | 0 | 1 | 0 | 0.7857 | 1 | 3.1257 | 3.5197 |

Lexical ranking led fusion on holdout MRR. The reranker did not improve that split. Literal coverage still misses facts, including 3 of 14 on the previously blind split. No learned reranker or provider change is justified by these samples.

## Synthetic scale

Ten alternating SQL pairs per question after warmup, using short filler rows, VACUUM ANALYZE and EXPLAIN (ANALYZE, BUFFERS). The index path still pays for exact identifier filtering.

At 2,000 rows the offline scale run measured baseline to indexed median SQL of 35.33 to 2.12 ms for deductible and 30.79 to 14.94 ms for premium plus ID. Native PostgreSQL under concurrent verification measured 459.27 ms for index creation with ShareLock and 615.14 ms for the 1,000-row query including ten long extractions. These single samples were slower than the previous 307.8 and 426.3 ms. No causal improvement or hosted SLO is claimed.

| Rows | Question | Method | P50 ms | P95 ms |
|---:|---|---|---:|---:|
| 100 | collision deductible | baseline | 3.73 | 5.0321 |
| 100 | collision deductible | lexical | 2.1948 | 2.4967 |
| 100 | premium OR-3451 | baseline | 3.624 | 3.9974 |
| 100 | premium OR-3451 | lexical | 2.5709 | 2.9097 |
| 500 | collision deductible | baseline | 11.4031 | 18.6577 |
| 500 | collision deductible | lexical | 2.0062 | 2.9359 |
| 500 | premium OR-3451 | baseline | 10.8163 | 11.3516 |
| 500 | premium OR-3451 | lexical | 5.2267 | 6.8341 |
| 2000 | collision deductible | baseline | 39.1274 | 49.3639 |
| 2000 | collision deductible | lexical | 2.3297 | 3.2261 |
| 2000 | premium OR-3451 | baseline | 33.3086 | 40.5648 |
| 2000 | premium OR-3451 | lexical | 16.0076 | 20.1628 |

## Earlier learned evaluation

Use an isolated Python 3.11 environment with onnxruntime 1.32.0, numpy 2.4.6 and tokenizers 0.22.2. Set RETRIEVAL_PYTHON to its executable and RETRIEVAL_MODELS to a directory with dense and cross subfolders. Each holds tokenizer.json and onnx/model.onnx saved as model.onnx. Public revisions were sentence-transformers/all-MiniLM-L6-v2 at 1110a243fdf4706b3f48f1d95db1a4f5529b4d41 and cross-encoder/ms-marco-MiniLM-L6-v2 at 233902d25c440f23af6f7d6e94d2946bac0bee0a. Run npm run eval:retrieval -- --learned --json once per split as above. Without --learned the old proxy remains explicit.

Second CPU run, one warmup per method. Masked mean normalized cosine over eligible documents, top 15 dense, reciprocal rank fusion, up to 12 pairs rescored by raw relevance logits. Inputs capped at 256 tokens. No model access to labels. Latency includes IPC and sequential candidate retrieval, excludes initialization and evidence selection. Complete counts answers with all literals and no unrelated spans. Conflicts and operands count cases with all required literals. Inactive counts raw candidate violations before evidence filtering. Unsupported is the share of questions with any unrelated span.

| Split | Method | R@5 | P@5 | MRR | nDCG | Complete | Conflicts | Operands | Inactive | Citation precision | Unsupported | Coverage | Abstain | P50 ms | P95 ms |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| development | baseline | 0.8529 | 0.2118 | 0.5623 | 0.6455 | 28 | 2 | 3 | 7 | 1 | 0 | 0.8537 | 1 | 2.7229 | 4.0278 |
| development | dense | 1 | 0.2412 | 0.9706 | 0.9783 | 29 | 2 | 3 | 0 | 1 | 0 | 0.878 | 1 | 11.2144 | 15.9928 |
| development | lexical | 0.9118 | 0.2235 | 0.9118 | 0.9118 | 29 | 2 | 3 | 0 | 1 | 0 | 0.878 | 1 | 5.118 | 7.2972 |
| development | hybrid | 1 | 0.2412 | 0.9804 | 0.9853 | 29 | 2 | 3 | 0 | 1 | 0 | 0.878 | 1 | 14.5929 | 18.2516 |
| development | reranked | 1 | 0.2412 | 1 | 1 | 29 | 2 | 3 | 0 | 1 | 0 | 0.878 | 1 | 133.8877 | 193.9886 |
| challenge | baseline | 1 | 0.2 | 0.875 | 0.9077 | 8 | 0 | 0 | 1 | 1 | 0 | 1 | 1 | 1.2381 | 2.1481 |
| challenge | dense | 1 | 0.2 | 1 | 1 | 8 | 0 | 0 | 0 | 1 | 0 | 1 | 1 | 5.1671 | 6.1252 |
| challenge | lexical | 1 | 0.2 | 1 | 1 | 8 | 0 | 0 | 0 | 1 | 0 | 1 | 1 | 2.8456 | 3.9105 |
| challenge | hybrid | 1 | 0.2 | 1 | 1 | 8 | 0 | 0 | 0 | 1 | 0 | 1 | 1 | 9.0803 | 12.1726 |
| challenge | reranked | 1 | 0.2 | 1 | 1 | 8 | 0 | 0 | 0 | 1 | 0 | 1 | 1 | 121.204 | 197.5504 |
| holdout | baseline | 0.8462 | 0.2 | 0.8462 | 0.8462 | 10 | 0 | 2 | 1 | 1 | 0 | 0.8125 | 1 | 2.0776 | 3.7072 |
| holdout | dense | 1 | 0.2308 | 1 | 1 | 10 | 0 | 2 | 0 | 1 | 0 | 0.8125 | 1 | 7.7855 | 16.0553 |
| holdout | lexical | 0.9231 | 0.2154 | 0.9231 | 0.9231 | 10 | 0 | 2 | 0 | 1 | 0 | 0.8125 | 1 | 4.0489 | 5.4693 |
| holdout | hybrid | 1 | 0.2308 | 0.9487 | 0.9615 | 10 | 0 | 2 | 0 | 1 | 0 | 0.8125 | 1 | 11.3789 | 13.3585 |
| holdout | reranked | 1 | 0.2308 | 1 | 1 | 10 | 0 | 2 | 0 | 1 | 0 | 0.8125 | 1 | 177.2769 | 294.61 |
| blind | baseline | 1 | 0.2333 | 0.7458 | 0.8092 | 9 | 1 | 0 | 4 | 1 | 0 | 0.7857 | 1 | 1.1457 | 2.0937 |
| blind | dense | 1 | 0.2333 | 0.9583 | 0.9692 | 9 | 1 | 0 | 0 | 1 | 0 | 0.7857 | 1 | 6.6564 | 8.3892 |
| blind | lexical | 1 | 0.2333 | 1 | 1 | 9 | 1 | 0 | 0 | 1 | 0 | 0.7857 | 1 | 3.7192 | 4.4983 |
| blind | hybrid | 1 | 0.2333 | 1 | 1 | 9 | 1 | 0 | 0 | 1 | 0 | 0.7857 | 1 | 9.2549 | 15.4446 |
| blind | reranked | 1 | 0.2333 | 1 | 1 | 9 | 1 | 0 | 0 | 1 | 0 | 0.7857 | 1 | 122.394 | 171.7545 |

The extra recall did not improve holdout citation coverage. Retain lexical defaults. Small reused fixtures test exact support and abstention. Generated answer faithfulness, general arithmetic, live namespaces and production cost remain unmeasured. No paid tokens. Separate invoice tests verify arithmetic and conflict refusal.
