import { resolveContainerAccess, wouldCreateCycle } from './access.util';

describe('resolveContainerAccess', () => {
  const teamBox = { userId: 'owner', teamId: 'team-1' };
  const privateBox = { userId: 'owner', teamId: null };

  it('dueño: lee y escribe', () => {
    expect(resolveContainerAccess('owner', privateBox, null)).toEqual({
      isOwner: true,
      canRead: true,
      canWrite: true,
    });
  });

  it('member y admin del equipo: leen y escriben', () => {
    for (const role of ['member', 'admin']) {
      const a = resolveContainerAccess('u2', teamBox, role);
      expect(a).toEqual({ isOwner: false, canRead: true, canWrite: true });
    }
  });

  it('viewer: solo lee', () => {
    expect(resolveContainerAccess('u2', teamBox, 'viewer')).toEqual({
      isOwner: false,
      canRead: true,
      canWrite: false,
    });
  });

  it('ajeno: nada', () => {
    expect(resolveContainerAccess('x', teamBox, null).canRead).toBe(false);
    expect(resolveContainerAccess('x', privateBox, 'admin').canRead).toBe(false);
  });

  it('rol desconocido no escribe', () => {
    expect(resolveContainerAccess('u2', teamBox, 'superuser').canWrite).toBe(false);
  });
});

describe('wouldCreateCycle', () => {
  // a -> b -> c (c es raíz)
  const parents: Record<string, string | null> = { a: 'b', b: 'c', c: null, d: null };
  const getParent = async (id: string) => parents[id] ?? null;

  it('padre de sí misma', async () => {
    expect(await wouldCreateCycle('a', 'a', getParent)).toBe(true);
  });

  it('poner a un descendiente como padre crea ciclo', async () => {
    // c bajo a: a -> b -> c -> a
    expect(await wouldCreateCycle('c', 'a', getParent)).toBe(true);
  });

  it('padre válido sin ciclo', async () => {
    expect(await wouldCreateCycle('d', 'a', getParent)).toBe(false);
    expect(await wouldCreateCycle('a', 'd', getParent)).toBe(false);
  });

  it('jerarquía más profunda que el tope se rechaza', async () => {
    const deep = async (id: string) => {
      const n = Number(id.slice(1));
      return n < 50 ? `n${n + 1}` : null;
    };
    expect(await wouldCreateCycle('x', 'n0', deep, 20)).toBe(true);
    expect(await wouldCreateCycle('x', 'n45', deep, 20)).toBe(false);
  });

  it('ciclo previo en datos no cuelga', async () => {
    const loop: Record<string, string> = { p: 'q', q: 'p' };
    expect(await wouldCreateCycle('z', 'p', async (id) => loop[id])).toBe(true);
  });
});
