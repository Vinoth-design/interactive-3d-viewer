// The existing native controls own compatibility, pricing and saved state.
// Show the most common choices inline and keep every option accessible.
const groups = [
  ['cabinetStep', 'Cabinet'],
  ['topStep', 'Vanity Top'],
  ['faucetStep', 'Faucet'],
  ['mirrorStep', 'Mirror'],
];
const shortNames = {
  metal: ['Bronze','Black','Chrome','Nickel','Brass'],
  knob: ['Original','Round','Square','Mushroom'],
  pull: ['Original','Bar','Arch','Edge','Square'],
  faucet: ['Single','4 in','8 in'],
  mirror: ['Original','Round','Rectangle','Arch','Pill'],
  topType: ['Vessel','Oval','Undermount'],
  splash: ['None','Matching'],
  bowl: ['White','Black'],
};
export function setupSteps(host, mode) {
  const nav = host.querySelector('.steps');
  const included = groups.slice(0, { cabinet: 1, combo: 2, complete: 4 }[mode]);
  const tabs = included.map(([id, label]) => {
    const button = document.createElement('button');
    button.id = id + 'Tab';
    button.textContent = label;
    button.setAttribute('role','tab');
    button.setAttribute('aria-controls',id);
    const panel = host.querySelector('#'+id);
    panel.setAttribute('role','tabpanel');
    panel.setAttribute('aria-labelledby',button.id);
    nav.append(button);
    return { button, panel };
  });
  function activate(index) {
    tabs.forEach(({button,panel},i)=>{
      button.tabIndex = i===index ? 0 : -1;
      button.setAttribute('aria-selected',String(i===index));
      panel.hidden = i!==index;
    });
  }
  tabs.forEach(({button},i)=>{
    button.onclick = () => activate(i);
    button.onkeydown = event => {
      const n=tabs.length;
      const target={ ArrowRight:(i+1)%n, ArrowLeft:(i+n-1)%n, Home:0, End:n-1 }[event.key];
      if(target===undefined)return;
      event.preventDefault();
      activate(target);
      tabs[target].button.focus();
    };
  });
  activate(0);
  const refresh=[];
  const cabinetChoices = {
    pull: [[0,'Short bar'],[1,'Bar'],[2,'Arch'],[4,'Square']],
    metal: [[4,'Brass'],[3,'Nickel'],[1,'Black']],
    knob: [[1,'Round'],[4,'Oval']],
  };
  for(const panel of host.querySelectorAll('.stepContent')){
    for(const select of panel.querySelectorAll('select')){
      const parent=select.parentElement;
      parent.classList.add('stepField');
      if(!shortNames[select.id])continue;
      const choices=document.createElement('div');
      choices.className='stepChoices';
      choices.setAttribute('role','group');
      choices.setAttribute('aria-label',select.labels[0].textContent);
      parent.append(choices);
      if(cabinetChoices[select.id]){
        if(select.id==='pull'){
          select.options[0].text='Short bar';
          select.options[3].disabled=true;
          select.options[3].hidden=true;
        }
        if(select.id==='knob') select.add(new Option('Oval','Oval'));
        for(const [index,label] of cabinetChoices[select.id]){
          const btn=document.createElement('button');
          btn.textContent=label;
          btn.onclick=()=>{
            if(select.selectedIndex===index)return;
            select.selectedIndex=index;
            select.dispatchEvent(new Event('change',{bubbles:true}));
          };
          choices.append(btn);
          refresh.push(()=>{
            btn.disabled=!select.options[index] || select.options[index].disabled;
            btn.setAttribute('aria-pressed',String(index===select.selectedIndex));
          });
        }
        continue;
      }
      const native=document.createElement('span');
      native.className='moreChoices';
      const current=document.createElement('span');
      current.setAttribute('aria-hidden','true');
      native.append(current,select);
      choices.append(native);
      refresh.push(()=>{
        const options=Array.from(select.options);
        const count=options.length>3?2:options.length;
        const overflow=options.length>count;
        if(choices.children.length===1 && count){
          for(let i=0;i<count;i++){
            const btn=document.createElement('button');
            btn.onclick=()=>{
              if(select.selectedIndex===i || select.options[i].disabled)return;
              select.selectedIndex=i;
              select.dispatchEvent(new Event('change',{bubbles:true}));
            };
            choices.insertBefore(btn,native);
          }
        }
        native.hidden=!overflow;
        for(let i=0;i<count;i++){
          const btn=choices.children[i];
          btn.textContent=shortNames[select.id][i];
          btn.title=options[i].text;
          btn.disabled=options[i].disabled;
          btn.setAttribute('aria-pressed',String(select.selectedIndex===i));
        }
        const extra=select.selectedIndex>=count;
        native.classList.toggle('picked',extra);
        current.textContent=(extra ? shortNames[select.id][select.selectedIndex] : 'More')+' ⌄';
      });
    }
  }
  return () => refresh.forEach(update=>update());
}

export async function downloadDimensions(row, size) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF();
  pdf.setTextColor('#36291f').setFont('helvetica','bold').setFontSize(11);
  pdf.text('VANITY / SHOWROOM',20,25);
  pdf.setFont('times','normal').setFontSize(29).text(row.collection+'  '+row.width_in+'"',20,48);
  pdf.setFont('helvetica','normal').setFontSize(13).text('Cabinet dimensions',20,62);
  const scale=Math.min(94/size.x,86/size.y,60/size.z);
  pdf.setDrawColor('#986e49').setFillColor('#f7f2ec');
  for(const [x,w,name] of [[20,size.x,'Front'],[130,size.z,'Side']]){
    pdf.rect(x,160-size.y*scale,w*scale,size.y*scale,'FD');
    pdf.text(name,x+w*scale/2,169,{align:'center'});
  }
  for(const [index,[label,length]] of [['Width',size.x],['Height',size.y],['Depth',size.z]].entries()){
    const y=190+index*12;
    pdf.text(label,20,y);
    pdf.text((length/.0254).toFixed(2)+' in',99,y,{align:'right'});
    pdf.text(Math.round(length*1000)+' mm',180,y,{align:'right'});
  }
  pdf.setFontSize(11);
  pdf.text('Approximate closed cabinet envelope from the 3D model, including hardware.',20,236);
  pdf.text('Top, faucet and mirror excluded. Verify dimensions before installation.',20,244);
  pdf.save(row.id+'-dimensions.pdf');
}
