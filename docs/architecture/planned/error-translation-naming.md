# Error Translation Decorator Naming

> **Status: Planned / Proposal（2026-11-28）**
>
> PR #109 の PoC、PR #114 の展開で採用済みの Error conversion decorator について、名前の意味を再検討する。ユーザーは UseCaseErrorTranslation を第一候補とする。名称変更の実装は未実施。現行契約や Error handling の意味は変更しない。

## 背景

現行の MapUseCaseError / MapRepositoryError / MapReadPortError は、lower-level failure を捕捉し、指定された Concrete Error.from(error) を適用して再 throw する Method Decorator。内部 MapError は例外捕捉と変換関数の適用だけを所有する。Error の意味解釈・cause・traceId は Concrete Error が所有する。

MapUseCaseError でも通じるが、UseCaseError を何かへ map するのか、UseCaseError へ変換するのかが名前だけでは曖昧。Layer を越える Error の意味変換は Exception Translation という語彙と整合するため、Translation を明示する名前を検討する。Decorator は method に振る舞いを付与する宣言なので、名詞形も自然な候補になる。

```ts
@UseCaseErrorTranslation(TravelPlanFindUseCaseError.from)
public async execute(id: TravelPlanId): Promise<TravelPlanWithPlaces> {
  return this.repository.find(id)
}
```

| 現行 | 第一候補 |
| --- | --- |
| MapUseCaseError | UseCaseErrorTranslation |
| MapRepositoryError | RepositoryErrorTranslation |
| MapReadPortError | ReadPortErrorTranslation |
| internal/MapError | internal/ErrorTranslation（内部名の候補） |

比較候補は TranslateToUseCaseError、MapToUseCaseError、CatchAsUseCaseError、RethrowAsUseCaseError。CatchAs は捕捉後に再 throw するか曖昧、Wrap は意味変換を単なる包み直しに限定して見せる可能性がある。Translation は Concrete Error の意味変換を表すが、Decorator 自身が分類を所有するわけではない。公開名 3 種と内部名の最終決定は実装時に行う。

## 移行・非目標

- 名前・ファイル名・明示 import・decorator call site・tests / type tests・正式 Architecture Specification / Agent Rules を整合して更新する。現行 Map 系の意味契約を維持し、名前だけを目的に独立した変換 Framework を追加しない。
- 同期 throw / native Promise rejection、this / arguments / success result、UseCaseError / RepositoryError / ReadPortError の nominal type 制約、Concrete from の分類・cause / traceId / identity を維持する。
- 明示 try/catch が必要な recovery / cleanup / partial failure 等の既存規則、CQ Execution と Presentation の責務境界を維持する。全 Error mapping API の一括 rename はしない。
- 公開 API の互換性が必要かは実際の利用範囲から判断する。単に旧名を残すための alias を先行追加しない。
- PR #114 と現行 main の正式仕様を起点に、型検査・全テスト・本番 build と独立 Review で behavior が変化しないことを確認する。

関連: [旧 Decorator 設計記録](usecase-error-conversion-decorator.md)、[PR #109](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/109)、[PR #114](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/114)、[Errors and Traceability](../06-errors-and-traceability.md)。
