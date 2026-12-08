# Future Platform Migration Roadmap

Project: Fantasy Football Draft Analyzer  
Project label: Automation and Review  
Status: future architecture note; no Phase 2a scope or code change

## Current role of Google Sheets

Sheets is the initial operating prototype, human review surface, and acceptance environment. It proves the draft-import contract, grading rules, audit ledger, comparison workflow, and editorial experience with real drafts before a larger application is funded or engineered.

The workbook is not assumed to be the permanent public application database or large-scale execution backend.

## Portability rules already in place

- No spreadsheet-cell formulas; calculations and writes are code-controlled.
- Phase 2 parsing and normalization are separated from Sheets/Drive/UI operations.
- Imports use stable canonical records, Import IDs, source identities, explicit versions, and append-only audit entries.
- Raw inputs, calculated results, and editorial text remain distinct.
- Future integrations attach through defined input/output boundaries rather than reading visual spreadsheet layouts.

## Additional rule for future phases

Before the first public web or mobile application, extract the remaining grading logic into a pure, platform-neutral function that accepts a versioned draft record and returns versioned grading results. Sheets may call that function during the transition, but the function must not depend on cell addresses.

## Likely future Google architecture

1. Google Sheets and Apps Script remain the prototype and internal administration/review console.
2. A persistent application data layer moves to Firestore or BigQuery according to the final transaction and analytics needs; uploaded files move from Drive archives to Cloud Storage when appropriate.
3. An API/service layer runs on a managed backend such as Cloud Run.
4. A web interface can be prototyped or built in Google AI Studio and maintained as ordinary source code in the repository.
5. Vertex AI supplies later AI services such as grounded player research, injury/role analysis, review prose, predictions, and agent workflows; it is not the primary spreadsheet replacement UI.
6. Looker Studio remains an optional dashboard/newsletter-style reporting layer over curated data, not the transaction or recommendation engine.

## Phase rule

This roadmap does not authorize migration, AI research, APIs, injury analysis, start/sit recommendations, predictions, or a public application. Each remains subject to its own design brief, review, approval, implementation, and live acceptance.
