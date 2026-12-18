// Parse the small, deliberately constrained YAML subset used by the turtle step files.
// Supports nested mappings/lists, scalar values, flow arrays, and literal block strings.
function scalar(value) {
  const v = value.trim();
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v === 'null' || v === '~') return null;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (v.startsWith('[') && v.endsWith(']')) return v.slice(1,-1).split(',').map(x => scalar(x));
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    if (v[0] === '"') { try { return JSON.parse(v); } catch {} }
    return v.slice(1,-1).replaceAll("''", "'");
  }
  return v;
}
export function parseYaml(source) {
  const lines=source.replaceAll('\r\n','\n').split('\n');
  const root={}; let currentStep=null, nestedList=null;
  for (let i=0;i<lines.length;i++) {
    const line=lines[i]; if (!line.trim() || line.trim()==='---') continue;
    if (/^steps:\s*$/.test(line)) { root.steps=[]; continue; }
    if (/^- /.test(line) && root.steps) { currentStep={};root.steps.push(currentStep);nestedList=null; const m=line.match(/^- ([^:]+):\s*(.*)$/);if(m)currentStep[m[1]]=scalar(m[2]);continue; }
    if (line.trim().startsWith('- ') && nestedList && currentStep) { currentStep[nestedList].push(scalar(line.trim().slice(2))); continue; }
    if (/^  - /.test(line)) { currentStep={};root.steps.push(currentStep);nestedList=null; const m=line.match(/^  - ([^:]+):\s*(.*)$/);if(m)currentStep[m[1]]=scalar(m[2]);continue; }
    const indent=line.match(/^ */)[0].length, m=line.trim().match(/^([^:]+):(?:\s*(.*))?$/); if(!m)continue;
    const key=m[1], value=m[2]??'';
    const target=indent>=2&&currentStep?currentStep:root;
    if(value.startsWith('|')) {
      const block=[];i++;while(i<lines.length && (lines[i].startsWith('    ')||lines[i]==='')) {block.push(lines[i].startsWith('    ')?lines[i].slice(4):'');i++;}i--;
      target[key]=block.join('\n')+'\n'; continue;
    }
    if(value==='>') { const block=[];i++;while(i<lines.length&&(lines[i].startsWith('    ')||lines[i]==='')){block.push(lines[i].trim());i++;}i--;target[key]=block.join(' ').trim();continue; }
    if(value==='') { if(key==='world'){root.world={};nestedList='world';}else if((key==='hints'||key==='concepts')&&target===currentStep){currentStep[key]=[];nestedList=key;}else target[key]={};continue; }
    if(indent===2&&nestedList==='world'&&root.world){root.world[key]=scalar(value);continue;}
    target[key]=scalar(value);
  }
  return root;
}
