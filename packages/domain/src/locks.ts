import type { OrderRequest } from "./trading.ts";

export interface SelfLockState {
  maxLeverage?: bigint;
  maxConsecutiveLosses?: number;
  consecutiveLosses: number;
  lockedUntil?: number;
}

export function checkSelfLock(lock: SelfLockState, order: OrderRequest, now: number): string | undefined {
  if (lock.lockedUntil !== undefined && now < lock.lockedUntil) return "self_lock_active";
  if (lock.maxLeverage !== undefined && order.leverage > lock.maxLeverage) return "self_lock_max_leverage";
  if (lock.maxConsecutiveLosses !== undefined && lock.consecutiveLosses >= lock.maxConsecutiveLosses) return "self_lock_loss_limit";
  return undefined;
}
