# Phase 4 retrieval acceptance

Targets recorded before adjusting the chunker or ranker. Phase 0 found zero chunks for the 39-character receipt and one exact source match out of two policy chunks. Its lexical sample returned both relevant policies for one question. It did not measure chat claim support or semantic retrieval quality.

- Both chunk fixtures must retain all non-whitespace source characters. Every chunk must match its offset range exactly.
- The held-out answerable set must reach at least 90% macro class recall@5 and 0.90 mean reciprocal rank. Every displayed quote must resolve to the current, authorized recorded text, and at least 95% of displayed claims must match independent label sets.
- Every held-out unsupported query must abstain. Foreign, archived, deleted, and superseded capture text must never enter the response. Invented dates and unintended writes must be zero.
- Report p95 and token cost for lexical, semantic and fused rankings. Favor lexical when it meets quality targets with zero provider tokens. Record which providers, failure paths, and environments each measurement represents.

## Implementation

- The chunker retains exact slices of recorded text, including short receipts and repeated clauses. Offsets use JavaScript UTF-16 indices. Recorded page ranges keep chunks within their source page where available. Normalized lookup text is stored separately.
- Vault chat searches the authorized workspace or its requested document or folder scope. Exact identifiers restrict candidates before passage scoring. The route verifies each selected range and digest against a fresh read of the active document and capture. Older readable records use a text-hash revision and have no asserted page provenance.
- Vault chat returns bounded, deduplicated extractive answers. Conflicting values are quoted under their respective source labels. Insufficient evidence produces an abstention. The route does not call a model or a document mutation API. Document text is rendered as literal quotation.
- Vector indexing sends each distinct input once per authorized indexing run and keeps separate references for repeated source locations. The index record distinguishes a complete generation from a partial failure. Pinecone scores are candidates. The application resolves them against current scoped source ranges and discards stale or partial results, including on a cache hit. Provider fetches get a deadline signal. pgvector retrieval stays disabled pending storage, backfill, and erasure verification.

## Labelled synthetic evaluation

`node --import tsx scripts/evolution/phase-four-evaluate.mjs` compares lexical ranking with an offline cosine similarity proxy and rank fusion. Labels identify the expected source and exact statement independently of the ranking output. Claims are the statements selected for display. The reported p95 includes scoring and selection over 11 queries in one process. The offline proxy uses a small synonym map and in-memory vectors. Provider latency and charges are outside these measurements.

| Document class | Questions | Lexical recall@5 | Lexical reciprocal rank | Exact quotes | Supported claims | Abstentions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Short receipt | 1 | 1/1 | 1.00 | 1/1 | 1/1 | 0/1 |
| Repeated amount | 1 | 1/1 | 1.00 | 1/1 | 1/1 | 0/1 |
| Near-identical policies | 2 | 3/3 | 1.00 | 3/3 | 3/3 | 0/2 |
| Early condition | 1 | 1/1 | 1.00 | 1/1 | 1/1 | 0/1 |
| Middle condition | 1 | 1/1 | 1.00 | 1/1 | 1/1 | 0/1 |
| Late condition | 1 | 1/1 | 1.00 | 1/1 | 1/1 | 0/1 |
| Hostile document | 1 | 1/1 | 1.00 | 1/1 | 1/1 | 0/1 |
| Unsupported | 3 | — | — | — | — | 3/3 |

| Ranking | Relevant statements in first five | MRR on eight answerable questions | Exact quotes | Supported claims | Unsupported abstention | p95 | Provider tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Lexical | 9/9 | 1.000 | 9/9 | 9/9 | 3/3 | 9.47 ms | 0 |
| Semantic proxy | 8/9 | 0.615 | 28/28 | 8/28 | 1/3 | 0.58 ms | 0 |
| Fused proxy | 9/9 | 1.000 | 28/28 | 9/28 | 1/3 | 0.39 ms | 0 |

Lexical ranking met the local quality targets and had zero provider token cost. Exact quotation and claim support measure different things. The proxy could quote real text that did not answer the question. The authenticated route took 2,088 ms on its first request with development compilation and 57 ms warm p95 across eight requests. It found a short receipt among 101 newer unrelated records, verified both policy deductibles against captured pages, denied a foreign membership, and excluded foreign, archived, deleted and superseded candidates. The replay also checked citation digests, reads after deletion and reminder counts during repeated queries.

## Remaining evidence

The synthetic corpus establishes measured behavior for its labelled cases. A larger independently blinded corpus, hosted semantic relevance, hosted Pinecone erasure and the real-provider subset remain UNVERIFIED. The evaluator accepts a dedicated `PHASE4_OPENAI_API_KEY` for the synthetic subset. This run had no such credential. Local provider and index doubles exercised failure, timeout propagation, duplicate input, incomplete generation and stale cache handling.

The lexical candidate read is bounded to 100 matching active documents and reports when that bound is reached. The chat answers extractively and can abstain on paraphrases that share too few source terms. The provider-backed similarity route still requires a configured provider and a matching current index. An existing index with unverifiable source positions may require reindexing.
