# Architecture Specification（アーキテクチャ仕様）

この Repository の人間向け current Architecture Specification は、領域ごとに `docs/architecture/` へ分割している。

- [Architecture Overview](architecture/README.md)
- [Structure and Ownership](architecture/01-structure-and-ownership.md)
- [Contexts and Domain](architecture/02-contexts-and-domain.md)
- [CQ UseCases and Execution](architecture/03-cq-usecases-and-execution.md)
- [Presentation and UI](architecture/04-presentation-and-ui.md)
- [Transport and API Boundary](architecture/05-transport-and-api-boundary.md)
- [Errors and Traceability](architecture/06-errors-and-traceability.md)
- [Logging and Observability](architecture/07-logging-and-observability.md)
- [Cross-Context Integration](architecture/08-cross-context-integration.md)
- [Coding and Module Conventions](architecture/09-coding-and-module-conventions.md)

設計の背景・動機は [Architecture Motivation](architecture-motivation.md) を参照する。

実装時の operational rule は `AGENTS.md` と `docs/agent/` が Source of Truth であり、Human-readable Specification と明示的に衝突する場合は implementation decision について Agent rules を優先し、Specification 側も後続変更で整合させる。

未確定の設計テーマは current specification と混ぜず、`docs/architecture/planned/` または `docs/implementation-notes.md` で管理する。
