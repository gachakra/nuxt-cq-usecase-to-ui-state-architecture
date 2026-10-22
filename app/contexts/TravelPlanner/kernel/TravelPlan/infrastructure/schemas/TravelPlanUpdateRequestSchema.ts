import { z } from 'zod'

/**
 * 基本情報保存の Transport contract。必須項目は省略せず、Collection 自体は non-nullable。
 * description の省略は対象外、null は explicit no value。文字列を一律 trim しない。
 * Mapper が undefined を null へ変換し、送信前の parse は HttpApiClient が実行する。
 */
export const TravelPlanUpdateRequestSchema = z.object({
  description: z.string().nullable().optional(),
  destination: z.string().min(1),
  end_date: z.iso.date(),
  highlights: z.array(z.string().min(1)),
  plan_title: z.string().min(1).max(80),
  start_date: z.iso.date(),
}).strict()

/**
 * 基本情報保存の JSON body。Application / Domain の入力型とは独立した Transport DTO。
 */
export type TravelPlanUpdateRequest = z.infer<typeof TravelPlanUpdateRequestSchema>
