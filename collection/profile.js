const api = 'https://ubpeojajyernadbpizlx.supabase.co';
const endpoint = api + '/functions/v1/collection-profile';
const token = location.hash.slice(1);
const $ = id => document.getElementById(id);
const node = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};
const icon = name => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  const use = document.createElementNS(svg.namespaceURI,'use');
  use.setAttribute('href','lucide.svg#' + name);
  svg.setAttribute('aria-hidden','true');
  svg.append(use);
  return svg;
};
const date = iso => new Date(iso+'T12:00:00Z').toLocaleDateString('en-US',
  {year:'numeric',month:'short',day:'numeric',timeZone:'UTC'});
const join = values => values.filter(Boolean).join(' · ');
const specs = b => join([b.proof && Number(b.proof)+' proof', b.size && (b.size>=1000 ? b.size/1000+' L' : b.size+' mL')]);
const release = b => join([b.year,b.batch]);
const same = (a,b) => a.id===b.id && a.variation===b.variation &&
  ['proof','year','batch','size'].every(k => !a[k] || !b[k] || a[k]===b[k]);
const mean = list => list.length ? list.reduce((n,b)=>n+Number(b.score),0)/list.length : null;

function photo(path, high=false) {
  const image = new Image();
  image.alt = '';
  image.loading = high?'eager':'lazy';
  if (high) image.fetchPriority = 'high';
  image.onerror = () => { image.onerror=null; image.src='default_bottle.png'; };
  image.src = path && !path.includes('..') && !path.startsWith('/') && !path.includes(':')
    ? api + '/storage/v1/object/public/bottle-images/'+path.split('/').map(encodeURIComponent).join('/')
    : 'default_bottle.png';
  return image;
}
function rating(b) {
  const el = node('span','rating');
  if (b.score != null) el.append(icon('Star'),Number(b.score).toFixed(2));
  else if (b.favorite) el.append(icon('Heart'),'Favorite');
  else el.textContent = specs(b);
  return el;
}
function stat(symbol,count,label) {
  const el=node('div');
  el.append(icon(symbol),node('b','',count.toLocaleString('en-US')),node('span','',label));
  $('stats').append(el);
}

const dialog = document.querySelector('dialog');
$('close').onclick = () => dialog.close();
dialog.onclick = e => { if(e.target===dialog) dialog.close(); };
function openPanel(...content) {
  $('detail').replaceChildren(...content);
  dialog.showModal();
  dialog.scrollTop=0;
}
function title(text) {
  const h=node('h2','',text);
  h.id='dialog-title';
  return h;
}
function details(b) {
  const art=node('div','art');
  art.append(photo(b.image,true));
  const content=[art,title(b.name),node('p','muted',join([b.style,b.origin])),
    node('p','specs',join([release(b),specs(b)]))];
  if (b.qty) content.push(node('p','',b.qty+' in collection'));
  for(const review of b.reviews || [b]) {
    if(!review.notes) continue;
    const section=node('section','entry');
    const line=node('div','line');
    line.append(node('strong','',date(review.date)),rating(review));
    section.append(line);
    review.notes.forEach((notes,i)=>{
      if(!notes.length) return;
      const row=node('p');
      row.append(node('b','',['Aroma','Taste','Mouthfeel','Finish'][i]), notes.join(', '));
      section.append(row);
    });
    content.push(section);
  }
  openPanel(...content);
}
function card(b,highlight=false) {
  const el=node('button',highlight?'highlight':'bottle');
  el.onclick=()=>details(b);
  el.setAttribute('aria-label',join([b.name,release(b),specs(b),b.notes && date(b.date)]));
  const art=node('span','art');
  art.append(photo(b.image,highlight));
  el.append(art);
  if(highlight) {
    const shortName=b.name.replace(/\s+(?:Kentucky )?Straight (?:Rye |Bourbon )?Whiske?y$/i,'')
      .replace(/ Whiskey Finished in .+$/i,'');
    el.append(node('strong','',shortName),rating(b));
  } else {
    if(b.favorite && !b.notes) art.append(icon('Heart'));
    if(b.qty>1) art.append(node('span','qty','×'+b.qty));
    if(b.notes) el.append(node('small','',date(b.date)));
    el.append(node('strong','',b.name),node('small','',join([release(b),specs(b)])));
    if (b.score!=null) el.append(rating(b));
    if(b.notes) el.append(node('p','muted',Array.from(new Set(b.notes.flat())).slice(0,5).join(', ')));
  }
  return el;
}
function share(profile) {
  const copy=node('button','gold','Copy link');
  copy.prepend(icon('Copy'));
  const link=node('input');
  link.readOnly=true;
  link.value=location.href;
  link.setAttribute('aria-label','Collection link');
  link.onclick=()=>link.select();
  copy.onclick=async()=>{
    try {
      await navigator.clipboard.writeText(link.value);
      copy.replaceChildren(icon('Check'),'Copied');
    } catch { link.select(); copy.textContent='Select and copy the link above'; }
  };
  const content=[title('Share collection'),node('p','muted',profile.name+' on Whiskey Atlas'),link,copy];
  if (navigator.share) {
    const send=node('button','share','Share via…');
    send.prepend(icon('Share2'));
    send.onclick=async()=>{
      try {await navigator.share({title:document.title,url:link.value});}
      catch(e){if(e.name!=='AbortError') link.select();}
    };
    content.push(send);
  }
  openPanel(...content);
}

function cabinets(items,slots) {
  const saved=new Map(), copies=new Map(), loose=[];
  for(const b of items) {
    for(let n=0;n<b.qty;n++) {
      const copy=copies.get(b.id)||0;
      copies.set(b.id,copy+1);
      const index=slots?.[copy?b.id+':'+copy:b.id];
      if(!Number.isSafeInteger(index)||index<0) {loose.push(b);continue;}
      const unit=Math.floor(index/24);
      if(!saved.has(unit)) saved.set(unit,Array(24));
      const panel=saved.get(unit);
      if(panel[index%24]) loose.push(b);
      else panel[index%24]=b;
    }
  }
  const panels=[...saved.keys()].sort((a,b)=>a-b).map(key=>saved.get(key));
  // The app fills open slots from the bottom. Filtered results read from the top.
  let cursor=0;
  for(const b of loose) {
    while(panels[Math.floor(cursor/24)]?.[cursor%24]) cursor++;
    const unit=Math.floor(cursor/24);
    if(!panels[unit]) panels.push(Array(24));
    panels[unit][cursor%24]=b;
    cursor++;
  }
  const content=document.createDocumentFragment();
  for(const panel of panels) {
    const cabinet=node('div','cabinet');
    for(const tier of [2,1,0]) {
      const row=node('div','tier tier-'+tier);
      const start=(slots?tier:2-tier)*8;
      for(let i=start;i<start+8;i++) {
        const b=panel[i];
        if(!b) {row.append(node('span'));continue;}
        const button=node('button','bottle');
        button.title=join([b.name,release(b),specs(b)]);
        button.setAttribute('aria-label',button.title);
        button.onclick=()=>details(b);
        button.append(photo(b.image));
        row.append(button);
      }
      cabinet.append(row);
    }
    content.append(cabinet);
  }
  return content;
}

// Combine identical releases for the list only. Saved shelf slots still address individual copies.
function listItems(items) {
  const releases=new Map();
  for(const b of items) {
    const key=JSON.stringify([b.id,b.variation,b.size,b.proof,b.batch,b.year,b.image]);
    const existing=releases.get(key);
    if(existing) {
      existing.qty+=b.qty;
      existing.favorite||=b.favorite;
    } else releases.set(key,{...b});
  }
  return [...releases.values()];
}

function bottleRow(b) {
  const row=node('button','bottle-row');
  row.onclick=()=>details(b);
  const info=node('span','bottle-info');
  info.append(node('strong','',b.name));
  const description=join([b.style,release(b)]);
  if(description) info.append(node('small','',description));
  const facts=node('span','facts');
  if(specs(b)) facts.append(node('span','',specs(b)));
  if(b.score!=null) facts.append(rating(b));
  if(b.favorite) {
    const heart=icon('Heart');
    heart.setAttribute('aria-label','Favorite');
    heart.removeAttribute('aria-hidden');
    facts.append(heart);
  }
  if(facts.childElementCount) info.append(facts);
  const qty=node('span','copies','×'+b.qty);
  qty.setAttribute('aria-label',b.qty+(b.qty===1?' bottle':' bottles'));
  row.append(photo(b.image),info,qty,icon('ChevronRight'));
  return row;
}

function browse(views,slots) {
  const search=$('search'),style=$('style'),sort=$('sort'),grid=$('grid');
  const position=$('position');
  const collectionRows=listItems(views.Collection.items);
  let mode='list';
  let active, matches, shown;
  const shelfOrder=new Option('Shelf order','shelf');
  function onShelf() {
    return active==='Collection' && mode==='shelf';
  }
  function inList() {
    return active==='Collection' && mode==='list';
  }
  function updatePosition() {
    const end=grid.scrollWidth-grid.clientWidth;
    $('shelf-nav').hidden=!onShelf() || end<=1;
    if ($('shelf-nav').hidden) return;
    const width=grid.firstElementChild.getBoundingClientRect().width;
    const left=Math.max(0,Math.min(grid.scrollLeft,end));
    const first=Math.round(left/width);
    const last=Math.min(shown,first+Math.round(grid.clientWidth/width));
    const label=(first+1===last?'Shelf '+last:(first+1)+'–'+last)+' of '+shown;
    $('range').textContent=label;
    position.max=Math.round(end/width);
    position.value=first;
    position.setAttribute('aria-valuetext',label);
    $('previous').disabled=left<=1;
    $('next').disabled=left>=end-1;
  }
  function move(direction) {
    const width=grid.firstElementChild.getBoundingClientRect().width;
    const step=Math.max(1,Math.round(grid.clientWidth/width));
    grid.scrollBy({
      left:direction*step*width,
      behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
    });
  }
  $('previous').onclick=()=>move(-1);
  $('next').onclick=()=>move(1);
  position.oninput=()=>{
    grid.scrollLeft=Number(position.value)*grid.firstElementChild.getBoundingClientRect().width;
  };
  grid.addEventListener('scroll',updatePosition,{passive:true});
  new ResizeObserver(updatePosition).observe(grid);
  function more() {
    const page=matches.slice(shown,shown+(inList()?24:12));
    const batch=document.createDocumentFragment();
    for (const b of page) batch.append(inList()?bottleRow(b):card(b));
    grid.append(batch);
    shown=grid.childElementCount;
    $('more').hidden=shown>=matches.length;
  }
  if('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>{
      if(inList() && entries.some(e=>e.isIntersecting) && shown<matches.length) more();
    },{rootMargin:'600px 0px'});
    observer.observe($('more'));
  }
  function layout() {
    // Fall back to paginated cards rather than expanding an oversized quantity into DOM nodes.
    const canExpand=active==='Collection' && matches.reduce((sum,b)=>sum+b.qty,0)<=10000;
    if(onShelf() && !canExpand) {
      mode='list';
      shelfOrder.remove();
    }
    $('layout').hidden=active!=='Collection';
    $('shelf-view').hidden=!canExpand;
    for(const button of $('layout').children) {
      button.setAttribute('aria-pressed',String(button.id===mode+'-view'));
    }
    grid.classList.toggle('list',inList());
    grid.classList.toggle('rail',onShelf());
    grid.replaceChildren();
    shown=0;
    if(onShelf()) {
      const original=sort.value==='shelf' && !style.value && !search.value.trim();
      grid.append(cabinets(matches,original?slots:null));
      shown=grid.childElementCount;
      $('more').hidden=true;
    } else more();
    grid.scrollLeft=0;
    updatePosition();
  }
  let lastSort='name';
  function changeMode(next) {
    if(mode===next) return;
    if(!onShelf()) lastSort=sort.value;
    const selected=sort.value;
    mode=next;
    if(onShelf()) {
      sort.prepend(shelfOrder);
      sort.value=!style.value && !search.value.trim()?'shelf':selected;
    } else {
      shelfOrder.remove();
      sort.value=selected==='shelf'?lastSort:selected;
    }
    filter();
  }
  $('list-view').onclick=()=>changeMode('list');
  $('shelf-view').onclick=()=>changeMode('shelf');
  $('grid-view').onclick=()=>changeMode('grid');
  function filter() {
    const norm = s=>s.toLowerCase().replace(/['’]/g,'');
    const terms=norm(search.value.trim()).split(/\s+/);
    const items=inList()?collectionRows:views[active].items;
    matches=items.filter(b=>{
      const text=norm(join([b.name,b.brand,b.style,b.origin,release(b),specs(b),b.notes?.flat().join(' ')]));
      return (!style.value || b.style===style.value) && terms.every(t=>text.includes(t));
    });
    const compare={
      name:(a,b)=>a.name.localeCompare(b.name),
      proof:(a,b)=>(b.proof||0)-(a.proof||0),
      score:(a,b)=>(b.score??-1)-(a.score??-1)
    }[sort.value];
    if(compare) matches.sort(compare);
    $('results').textContent=matches.length?'':views[active].items.length?'No bottles match these filters.':'No entries yet.';
    layout();
  }
  function select(key) {
    active=key;
    for (const tab of $('tabs').children) tab.setAttribute('aria-pressed',String(tab.dataset.tab===key));
    const styles=[...new Set(views[key].items.map(b=>b.style).filter(Boolean))].sort();
    style.replaceChildren(new Option('All styles',''),...styles.map(s=>new Option(s,s)));
    sort.replaceChildren(new Option(key==='Tastings'?'Latest tastings':'Recently added','new'),
      new Option('Name A–Z','name'),new Option('Highest proof','proof'),new Option('Highest rated','score'));
    if(key==='Collection') {
      lastSort='name';
      sort.value=lastSort;
    }
    if(onShelf()) {
      sort.prepend(shelfOrder);
      sort.value='shelf';
    }
    search.value='';
    filter();
  }
  for(const [key,view] of Object.entries(views)){
    const tab=node('button');
    tab.dataset.tab=key;
    tab.append(icon(view.icon),key,node('span','',view.count??view.items.length));
    tab.onclick=()=>select(key);
    $('tabs').append(tab);
  }
  search.oninput=style.onchange=sort.onchange=filter;
  $('more').onclick=more;
  select('Collection');
}
function render(p) {
  const shelf=p.items.filter(b=>b.qty>0), reviews=p.items.filter(b=>b.notes);
  const total=shelf.reduce((n,b)=>n+b.qty,0);
  const byId=new Map();
  for(const r of reviews){
    if(!byId.has(r.id)) byId.set(r.id,[]);
    byId.get(r.id).push(r);
  }
  for(const b of p.items.filter(i=>!i.notes)){
    b.reviews=(byId.get(b.id)||[]).filter(r=>same(b,r));
    b.score=mean(b.reviews.filter(r=>r.score!=null));
  }
  document.title=p.name+'’s collection | Whiskey Atlas';
  $('name').textContent=p.name;
  $('portrait').textContent=p.name.charAt(0).toUpperCase();
  for(const key of ['avatar','cover']){
    if(!p[key]) continue;
    const img=key==='cover'?$('banner'):new Image();
    img.alt='';
    img.onload=()=>{if(key==='cover') img.hidden=false; else $('portrait').replaceChildren(img);};
    fetch(endpoint,{method:'POST',body:JSON.stringify({token,media:key}),cache:'no-store'})
      .then(r=>r.ok?r.blob():null)
      .then(blob=>{if(blob) img.src=URL.createObjectURL(blob);})
      .catch(()=>{});
  }
  stat('Wine',total,'Bottles');
  stat('Barrel',new Set(shelf.map(b=>b.brand).filter(Boolean)).size,'Brands');
  stat('NotebookPen',reviews.length,'Tastings');
  const seen=new Set();
  // Manual order is restricted to bottles still visible in this collection.
  const candidates=Array.isArray(p.showcase)
    ? p.showcase.map(id=>shelf.find(b=>b.id===id)).filter(Boolean)
    : shelf.filter(b=>b.score!=null).sort((a,b)=>b.score-a.score);
  const top=candidates.filter(b=>!seen.has(b.id)&&seen.add(b.id)).slice(0,5);
  if(top.length){
    document.querySelector('.shelf').hidden=false;
    for(const b of top) $('highlights').append(card(b,true));
  }
  browse({
    Collection:{icon:'LibraryBig',items:shelf,count:total},
    Favorites:{icon:'Heart',items:p.items.filter(b=>b.favorite)},
    Wishlist:{icon:'Bookmark',items:p.items.filter(b=>b.wish)},
    Tastings:{icon:'NotebookPen',items:reviews}
  },p.slots||{});
  $('share').hidden=false;
  $('share').onclick=()=>share(p);
  $('status').hidden=true;
  document.querySelector('main').hidden=false;
}

async function load() {
  if(!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(token)) {
    $('status').textContent='This collection link is unavailable.';
    return;
  }
  try {
    const response=await fetch(endpoint,{method:'POST',body:JSON.stringify({token}),cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(response.status===404) {
      $('status').textContent='This collection is private or no longer shared.';
      return;
    }
    if(!response.ok) throw new Error();
    render(await response.json());
  } catch {
    $('status').textContent='Unable to open this collection. ';
    const retry=node('button','share','Try again');
    retry.onclick=()=>location.reload();
    $('status').append(retry);
  }
}
window.onhashchange=()=>location.reload();
load();
