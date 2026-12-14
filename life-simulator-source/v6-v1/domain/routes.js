// Deliberately narrow bridges. Suggestions are not historical event handlers.
export const routes={}
export function route(ids,action,next){
 for(const id of ids.split(" "))routes[id]={action,next}
}
route("T001 T007 T014","homework","talent-math")
route("T002","talent-memory","talent-reading")
route("T003 T008","talent-math","talent-memory")
route("T004","talent-math","draw")
route("T005 T010","talent-reading","talent-writing")
route("T006","talent-language","talent-reading")
route("T009","research","talent-writing")
route("T012 T021 T029 T030","community","community")
route("T015","draw","talent-music")
route("T018 T019","talent-music","talent-music")
route("T022 T026","chores","father")
route("T027","father","chores")
