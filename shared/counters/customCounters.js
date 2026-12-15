// Custom counter IDs are stable; labels are display-only. A dedicated namespace
// keeps user-defined counters out of character slugs, histories and aggregates.
export const MAX_CUSTOM_COUNTERS = 5;
export const MAX_CUSTOM_LABEL_LENGTH = 10;
const RESERVED = new Set(['WIN','LOSS','LOSE','RATE','DOUBLE','TRIPLE','BLAS','X2','X3']);
const ID = '[a-z0-9_-]{1,64}';
const KEY = new RegExp(`^custom:(${ID}):([A-Z0-9][A-Z0-9 -]{0,9})$`);
const OP = new RegExp(`^custom-(create|rename|delete):(${ID})(?::([A-Z0-9][A-Z0-9 -]{0,9}))?$`);
export const isCustomKey = key => typeof key === 'string' && (key.startsWith('custom:') || key.startsWith('custom-') && /^custom-(create|rename|delete):/.test(key));
export const normalizeCustomLabel = value => typeof value === 'string' ? value.trim().toUpperCase() : '';
export const validCustomLabel = label => typeof label === 'string' && /^[A-Z0-9][A-Z0-9 -]{0,9}$/.test(label) && label === label.trim() && !RESERVED.has(label);
export const customCounterId = key => typeof key === "string" ? KEY.exec(key)?.[1] ?? null : null;
export const customKey = ({id,label}) => `custom:${id}:${label}`;
export const customCount = value => Number.isFinite(Number(value)) ? Math.max(0, Math.min(99999, Math.trunc(Number(value)))) : 0;
export function readCustomCounters(scores) {
  const rows = [];
  for (const [key,value] of Object.entries(scores ?? {})) {
    const match = KEY.exec(key);
    if (!match || !validCustomLabel(match[2]) || rows.some(row=>row.id===match[1] || row.label===match[2])) continue;
    rows.push({id:match[1],label:match[2],value:customCount(value)});
    if (rows.length === MAX_CUSTOM_COUNTERS) break;
  }
  return rows;
}
export function customScoreEntries(rows) {
  return Object.fromEntries((Array.isArray(rows)?rows:[]).filter(row=>row && typeof row.id === 'string' && new RegExp(`^${ID}$`).test(row.id) && validCustomLabel(row.label)).slice(0,MAX_CUSTOM_COUNTERS).map(row=>[customKey(row),customCount(row.value)]));
}
export function replaceCustomScores(scores, rows) {
  return {...Object.fromEntries(Object.entries(scores).filter(([key])=>!isCustomKey(key))),...customScoreEntries(rows)};
}
export function customOperation(kind,id,label) { return `custom-${kind}:${id}${label===undefined?'':':'+label}`; }
function invalid(message,status=400) { return Object.assign(new Error(message),{status}); }
// The same pure reducer runs on the server and during optimistic queue replay.
export function applyCustomMutation(rows,key,delta) {
  const current = rows.map(row=>({...row}));
  const operation = OP.exec(key);
  if (operation) {
    const [,kind,id,label] = operation;
    if (delta!==1 || (kind==='delete'?label!==undefined:!validCustomLabel(label))) throw invalid('invalid custom counter');
    const index=current.findIndex(row=>row.id===id);
    if (kind==='delete') return current.filter(row=>row.id!==id);
    if (kind==='create' && index!==-1) { if(current[index].label===label) return current; throw invalid('custom counter ID already exists'); }
    if (kind==='rename' && index===-1) throw invalid('custom counter not found',404);
    if (current.some(row=>row.id!==id && row.label===label)) throw invalid('custom counter label already exists');
    if (kind==='create') {
      if(current.length>=MAX_CUSTOM_COUNTERS) throw invalid('custom counter limit reached');
      return [...current,{id,label,value:0}];
    }
    current[index].label=label;
    return current;
  }
  const match=KEY.exec(key);
  if(!match || !validCustomLabel(match[2]) || !Number.isInteger(delta) || delta===0) throw invalid('invalid custom counter mutation');
  const index=current.findIndex(row=>row.id===match[1]);
  if(index===-1) throw invalid('custom counter not found',404);
  current[index].value=customCount(current[index].value+delta);
  return current;
}
export function diffCustomCounters(before,after) {
  const previous=readCustomCounters(before), next=readCustomCounters(after);
  const mutations=[];
  for (const row of previous) if(!next.some(item=>item.id===row.id)) mutations.push({key:customOperation('delete',row.id,undefined),delta:1});
  for (const row of next) {
    const old=previous.find(item=>item.id===row.id);
    if(!old) mutations.push({key:customOperation('create',row.id,row.label),delta:1});
    else if(old.label!==row.label) mutations.push({key:customOperation('rename',row.id,row.label),delta:1});
    const delta=row.value-(old?.value??0);
    if(delta) mutations.push({key:customKey(row),delta});
  }
  return mutations;
}
