import type { BudgetSetting } from '~/contexts/TravelPlanner/capabilities/Budgeting/domain/BudgetSetting'
import { Money } from '~/contexts/TravelPlanner/shared/domain/Money'

/**
 * 上限の未保存入力。空文字は未設定であり、0円とは区別する。
 * Query の再取得による入力の置換方針は PageModel が所有する。
 */
export interface BudgetLimitForm {
  amount: string
}

/**
 * 空欄と0円を区別した入力・変換を所有する。Form instance の保持や同期は Page が判断する。
 */
export const BudgetLimitForm = {

    fromSetting(setting: BudgetSetting): BudgetLimitForm {
      return { amount: setting.limit === undefined ? '' : String(setting.limit.amount) }
    },

    isValid(form: BudgetLimitForm): boolean {
      const amount = form.amount.trim()
      return amount === '' || (/^\d+$/.test(amount) && Number.isSafeInteger(Number(amount)))
    },

    toLimit(form: BudgetLimitForm): Money | undefined {
      return form.amount.trim() === '' ? undefined : Money.create(Number(form.amount))
    },
}
