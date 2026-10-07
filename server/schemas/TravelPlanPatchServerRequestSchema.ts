import { z } from 'zod'

import { TravelPlanRenameServerRequestSchema } from './TravelPlanRenameServerRequestSchema'

/**
 * PATCH endpoint の Server ingress contract。既存 title-only Rename を含む入力を受理する。
 *
 * Application の基本情報保存は他項目も必須だが、共有 endpoint では省略を更新対象外として
 * 扱う。description の null だけは explicit no value、highlights の [] は明示的な空配列。
 * title 固有の従来の正規化は維持し、他項目への共通 trim / default は導入しない。
 * Client Context Schema から独立して Server boundary が所有する。
 */
export const TravelPlanPatchServerRequestSchema = TravelPlanRenameServerRequestSchema.extend({
  description: z.string().nullable().optional(),
  destination: z.string().min(1).optional(),
  end_date: z.iso.date().optional(),
  highlights: z.array(z.string().min(1)).optional(),
  start_date: z.iso.date().optional(),
})

/**
 * Server ingress で検証済みの PATCH body。JSON は present + undefined を表現しない。
 */
export type TravelPlanPatchServerRequest = z.infer<typeof TravelPlanPatchServerRequestSchema>
