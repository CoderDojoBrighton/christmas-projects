// Parse the small, deliberately constrained YAML subset used by the turtle step files.
// Supports nested mappings/lists, scalar values, flow arrays, and literal block strings.
function scalar(value) {
  const v=value.trim();
  if (v==='true') return true;
  if (v==='false') return false;
  if (v==='null'||v==='~') return null;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (v.startsWith('[')&&v.endsWith(']')) return v.slice(1,-1).split(',').map(x=>scalar(x));
  if ((v.startsWith('"')&&v.endsWith('"'))||(v.startsWith("'")&&v.endsWith("'"))) {
    if (v[0]==='"') { try { return JSON.parse(v); } catch {} }
    return v.slice(1,-1).replaceAll("''","'");
  }
  return v;
}

export function parseYaml(source) {
  const lines=source.replaceAll('\r\n','\n').split('\n');
  const root={};
  let currentStep=null;   // the step mapping being built
  let nestedList=null;    // key of a list whose '- ' items we are collecting
  const isSeqItem=line=>/^\s*- /.test(line);
  const isKeyLine=line=>/^\s*[^:\s][^:]*:(\s|$)/.test(line);

  for(let i=0;i<lines.length;i++) {
    const line=lines[i];
    if (!line.trim()||line.trim()==='---') continue;

    if (/^steps:\s*$/.test(line)) { root.steps=[]; currentStep=null; nestedList=null; continue; }

    if (isSeqItem(line) && line.match(/^ */)[0].length === 2) {
      const trimmed=line.trim();
      const rest=trimmed.slice(2);
      if (isKeyLine(rest)) {
        // A new step starting with '- key: value'.
        currentStep={}; root.steps.push(currentStep); nestedList=null;
        const m=rest.match(/^([^:]+):\s*(.*)$/);
        if (m) currentStep[m[1]]=scalar(m[2]);
        continue;
      }
      if (nestedList && currentStep) {
        // A list item ('- value') belonging to the current nested list.
        currentStep[nestedList].push(scalar(rest));
        continue;
      }
      // Unexpected shape; ignore.
      continue;
    }

    if (isSeqItem(line) && currentStep && nestedList === 'guide') {
      const rest=line.trim().slice(2);
      const item={};
      const entry=rest.match(/^([^:]+):\s*(.*)$/);
      if(entry)item[entry[1]]=scalar(entry[2]);
      currentStep.guide.push(item);
      continue;
    }
    if (isSeqItem(line) && currentStep && ['hints','concepts'].includes(nestedList)) {
      currentStep[nestedList].push(scalar(line.trim().slice(2)));
      continue;
    }

    const indent=line.match(/^ */)[0].length;
    const m=line.trim().match(/^([^:]+):(?:\s*(.*))?$/);
    if (!m) continue;
    const key=m[1], value=m[2]??'';
    const target=indent>=2&&currentStep
      ? (nestedList==='guide'&&indent>=8&&currentStep.guide?.length?currentStep.guide.at(-1):currentStep)
      :root;

    if (value.startsWith('|')) {
      // Literal block scalar: consume following lines indented deeper than the key line.
      const block=[];
      let blockIndent=null;
      i++;
      while (i<lines.length) {
        const l=lines[i];
        if (l.trim()==='') { block.push(''); i++; continue; }
        const ind=l.match(/^ */)[0].length;
        if (blockIndent===null) blockIndent=ind;
        if (ind<=indent) break;
        block.push(l.slice(blockIndent));
        i++;
      }
      i--;
      target[key]=block.join('\n')+'\n';
      continue;
    }

    if (value==='>') {
      const block=[];
      i++;
      while (i<lines.length && (isSeqItem(lines[i])||lines[i].trim()==='')) {
        if (lines[i].trim()==='') { block.push(''); i++; continue; }
        block.push(lines[i].trim()); i++;
      }
      i--;
      target[key]=block.join(' ').trim();
      continue;
    }

    if (value==='') {
      if (key==='world') { root.world={}; nestedList='world'; }
      else if ((key==='hints'||key==='concepts'||key==='guide') && target===currentStep) { currentStep[key]=[]; nestedList=key; }
      else target[key]={};
      continue;
    }

    if (nestedList==='world' && root.world) { root.world[key]=scalar(value); continue; }
    target[key]=scalar(value);
  }
  return root;
}
