import type { HttpStatus } from '@nestjs/common';

/**
 * 利用者が中断したリクエストの応答（利用者には届かない。nginx の慣習に合わせる。Web の中継と同じ）。
 * 障害ではないため、ログに出さない（AllExceptionsFilter）
 */
export const CLIENT_CLOSED_REQUEST = 499 as HttpStatus;
