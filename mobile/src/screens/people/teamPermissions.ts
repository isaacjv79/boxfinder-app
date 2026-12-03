/**
 * Quién puede quitar a un miembro de un equipo. Coincide con
 * `backend/src/teams/teams.service.ts` (removeMember): dueño, admin o uno
 * mismo; el dueño del equipo nunca se puede quitar.
 */
export function canRemoveMember(args: {
  ownerId: string;
  myUserId: string | undefined;
  myRole: string | undefined;
  memberUserId: string;
}): boolean {
  const { ownerId, myUserId, myRole, memberUserId } = args;
  if (!myUserId || memberUserId === ownerId) {
    return false;
  }
  return ownerId === myUserId || myRole === 'admin' || memberUserId === myUserId;
}

/** Borrar el equipo: solo su dueño (y con sesión). */
export function canDeleteTeam(args: {
  ownerId: string;
  myUserId: string | undefined;
}): boolean {
  return !!args.myUserId && args.ownerId === args.myUserId;
}
