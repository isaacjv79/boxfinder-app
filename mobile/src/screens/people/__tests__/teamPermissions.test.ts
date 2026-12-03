import { canDeleteTeam, canRemoveMember } from '../teamPermissions';

const base = { ownerId: 'o', myUserId: 'me', myRole: 'member', memberUserId: 'x' };

describe('canRemoveMember', () => {
  it('el dueño puede quitar a otros', () => {
    expect(canRemoveMember({ ...base, myUserId: 'o', myRole: 'admin' })).toBe(true);
  });
  it('un admin puede quitar a otros', () => {
    expect(canRemoveMember({ ...base, myRole: 'admin' })).toBe(true);
  });
  it('un miembro puede salirse a sí mismo', () => {
    expect(canRemoveMember({ ...base, memberUserId: 'me' })).toBe(true);
  });
  it('un miembro no puede quitar a otro', () => {
    expect(canRemoveMember(base)).toBe(false);
  });
  it('nadie puede quitar al dueño', () => {
    expect(canRemoveMember({ ...base, myUserId: 'o', memberUserId: 'o' })).toBe(false);
    expect(canRemoveMember({ ...base, myRole: 'admin', memberUserId: 'o' })).toBe(false);
  });
  it('sin sesión no puede nada', () => {
    expect(canRemoveMember({ ...base, myUserId: undefined })).toBe(false);
  });
});

describe('canDeleteTeam', () => {
  it('solo el dueño puede borrar el equipo', () => {
    expect(canDeleteTeam({ ownerId: 'o', myUserId: 'o' })).toBe(true);
    expect(canDeleteTeam({ ownerId: 'o', myUserId: 'me' })).toBe(false);
  });
  it('sin sesión no puede', () => {
    expect(canDeleteTeam({ ownerId: 'o', myUserId: undefined })).toBe(false);
    expect(canDeleteTeam({ ownerId: '', myUserId: undefined })).toBe(false);
  });
});
