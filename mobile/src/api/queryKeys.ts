export const queryKeys = {
  sessionUserId: ['session', 'user-id'] as const,
  garden: ['garden', 'owner'] as const,
  gardenLines: (plantIds: string[]) => ['garden', 'lines', ...plantIds] as const,
  /** Prefix of every garden read, for invalidating them together. */
  gardenAll: ['garden'] as const,
} as const;
