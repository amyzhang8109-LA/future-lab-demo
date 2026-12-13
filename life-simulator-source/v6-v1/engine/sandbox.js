import { LifeCoordinator } from "./life.js";
// Volatile store. Same commands, version checks, no access to live IndexedDB.
export function sandbox(id = "preview") {
  let state;
  const coordinator = new LifeCoordinator({
    load: async (key) => (key === id ? structuredClone(state) : null),
    save: async (next, prev) => {
      if ((prev?.revision ?? 0) !== (state?.revision ?? 0))
        throw Error("STALE_REVISION");
      state = structuredClone(next);
    },
  });
  return {
    get: () => structuredClone(state),
    call: (
      type,
      payload = {},
      commandId = String((state?.revision ?? 0) + 1),
      expectedRevision = state?.revision ?? 0,
    ) =>
      coordinator.dispatch({
        lifeId: id,
        type,
        payload,
        commandId,
        expectedRevision,
      }),
  };
}
