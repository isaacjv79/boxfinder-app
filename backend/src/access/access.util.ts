export const TEAM_ROLES = ['admin', 'member', 'viewer'] as const;

export const WRITE_ROLES: readonly string[] = ['admin', 'member'];

export const MAX_HIERARCHY_DEPTH = 20;

export interface ContainerAccess {
  isOwner: boolean;
  canRead: boolean;
  canWrite: boolean;
}

/**
 * Regla única de permisos sobre una caja.
 * - canRead: dueño, o miembro (cualquier rol) del equipo de la caja.
 * - canWrite: dueño, o miembro con rol admin/member (nunca viewer).
 * `membershipRole` es el rol del usuario en el equipo de la caja (null si no es miembro).
 */
export function resolveContainerAccess(
  userId: string,
  container: { userId: string; teamId: string | null },
  membershipRole: string | null,
): ContainerAccess {
  if (container.userId === userId) {
    return { isOwner: true, canRead: true, canWrite: true };
  }
  if (!container.teamId || !membershipRole) {
    return { isOwner: false, canRead: false, canWrite: false };
  }
  return {
    isOwner: false,
    canRead: true,
    canWrite: WRITE_ROLES.includes(membershipRole),
  };
}

/**
 * ¿Poner `newParentId` como padre de `containerId` crea un ciclo?
 * Recorre ancestros con tope; si se pasa del tope también se considera inválido.
 */
export async function wouldCreateCycle(
  containerId: string,
  newParentId: string,
  getParentId: (id: string) => Promise<string | null | undefined>,
  maxDepth = MAX_HIERARCHY_DEPTH,
): Promise<boolean> {
  if (newParentId === containerId) return true;
  let current: string = newParentId;
  const seen = new Set<string>([current]);
  for (let depth = 0; depth < maxDepth; depth++) {
    const parent = await getParentId(current);
    if (!parent) return false;
    if (parent === containerId || seen.has(parent)) return true;
    seen.add(parent);
    current = parent;
  }
  return true;
}
