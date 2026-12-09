
const menuButton=document.querySelector('.menu-button');
const nav=document.querySelector('.nav');
if(menuButton&&nav) menuButton.addEventListener('click',()=>nav.classList.toggle('open'));
document.querySelectorAll('[data-year]').forEach(el=>el.textContent=new Date().getFullYear());

// GitHub public profile statistics. No token is required for basic public data.
async function loadGithubStats(){
  const user='dpplox';
  const fields={repos:document.querySelector('[data-gh-repos]'),followers:document.querySelector('[data-gh-followers]'),following:document.querySelector('[data-gh-following]'),stars:document.querySelector('[data-gh-stars]'),name:document.querySelector('[data-gh-name]'),bio:document.querySelector('[data-gh-bio]'),avatar:document.querySelector('[data-gh-avatar]')};
  if(!fields.repos) return;
  try{
    const [profileRes,reposRes]=await Promise.all([
      fetch(`https://api.github.com/users/${user}`),
      fetch(`https://api.github.com/users/${user}/repos?per_page=100&sort=updated`)
    ]);
    if(!profileRes.ok||!reposRes.ok) throw new Error('GitHub API unavailable');
    const profile=await profileRes.json(), repos=await reposRes.json();
    fields.repos.textContent=profile.public_repos ?? '—';
    fields.followers.textContent=profile.followers ?? '—';
    fields.following.textContent=profile.following ?? '—';
    fields.stars.textContent=repos.reduce((sum,repo)=>sum+(repo.stargazers_count||0),0);
    if(fields.name) fields.name.textContent=profile.name||profile.login;
    if(fields.bio) fields.bio.textContent=profile.bio||'Public GitHub profile';
    if(fields.avatar&&profile.avatar_url) fields.avatar.src=profile.avatar_url;
    const list=document.querySelector('[data-gh-repolist]');
    if(list){
      const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
      const top=repos.filter(r=>!r.fork).slice(0,5);
      list.innerHTML=top.length?top.map(r=>`<a class="repo" href="${r.html_url}" target="_blank" rel="noopener"><div><b>${esc(r.name)}</b><small>${esc(r.description||'No description')}</small></div><span class="meta">${esc(r.language||'')} ★ ${r.stargazers_count}</span></a>`).join(''):'<div class="repo-empty">No public repositories yet.</div>';
    }
  }catch(e){
    ['repos','followers','following','stars'].forEach(k=>{if(fields[k])fields[k].textContent='—'});
    const l=document.querySelector('[data-gh-repolist]');if(l)l.innerHTML='<div class="repo-empty">Could not load repositories right now.</div>';
    if(fields.bio) fields.bio.textContent='GitHub stats could not be loaded right now. Open the profile directly.';
  }
}
loadGithubStats();

// Zegar w pasku zadań
function tick(){const d=new Date();document.querySelectorAll('[data-clock]').forEach(el=>el.textContent=d.toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'}));}
tick();setInterval(tick,15000);

// ===== AUTOMATYCZNA LISTA PROJEKTÓW z folderu /projects =====
// Każdy plik .html / .htm wrzucony do folderu "projects" w repo = osobna karta.
// Nazwa karty = nazwa pliku (bez rozszerzenia). Kliknięcie otwiera plik.
// Na GitHub Pages user/repo wykrywa się sam. Jeśli strona stoi gdzie indziej, wpisz je tu:
const PROJECTS_CFG={user:'dpplox',repo:'',folder:'projects'};
async function loadProjects(){
  const grid=document.querySelector('[data-projects]'); if(!grid) return;
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const isPage=n=>/\.html?$/i.test(n);
  let user=PROJECTS_CFG.user, repo=PROJECTS_CFG.repo;
  if(!repo && location.hostname.endsWith('.github.io')){
    user=location.hostname.split('.')[0];
    const seg=location.pathname.split('/')[1];
    repo=(seg&&!seg.includes('.'))?seg:`${user}.github.io`;
  }
  let names=null, why='', apiCount=-1; const key='fh-projects';
  const warn=m=>{const p=document.querySelector('.empty-state p');if(p)p.textContent=m;};
  try{const c=JSON.parse(sessionStorage.getItem(key)||'null'); if(c&&c.names&&c.names.length&&Date.now()-c.t<300000) names=c.names;}catch(e){}
  if(!names&&repo){ // 1) GitHub API
    try{
      const r=await fetch(`https://api.github.com/repos/${user}/${repo}/contents/${PROJECTS_CFG.folder}`,{cache:'no-store'});
      if(r.ok){const all=await r.json(); apiCount=all.length; names=all.filter(f=>f.type==='file'&&isPage(f.name)).map(f=>f.name);}
      else why=`GitHub API: HTTP ${r.status}`+(r.status===403?' (limit zapytań - poczekaj ok. godziny)':'');
    }catch(e){why='GitHub API: '+e.message;}
  }
  if(!names){ // 2) wylistowanie folderu przez serwer (np. lokalnie)
    try{
      const r=await fetch(PROJECTS_CFG.folder+'/');
      if(r.ok){const doc=new DOMParser().parseFromString(await r.text(),'text/html');
        names=[...doc.querySelectorAll('a')].map(a=>decodeURIComponent((a.getAttribute('href')||'').split('/').pop())).filter(isPage);}
    }catch(e){}
  }
  if(!names){warn('Nie udało się wczytać listy projektów. '+(why||'Brak repo.')+'');return;}
  if(!names.length&&apiCount>0) warn(`Znaleziono ${apiCount} plików w /${PROJECTS_CFG.folder}, ale żaden nie kończy się na .html lub .htm.`);
  if(names.length){try{sessionStorage.setItem(key,JSON.stringify({t:Date.now(),names}));}catch(e){}}
  names=[...new Set(names)].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'}));
  grid.insertAdjacentHTML('beforeend',names.map(n=>`<a class="quick-card" href="${PROJECTS_CFG.folder}/${encodeURIComponent(n)}"><div class="quick-icon">✦</div><h3>${esc(n.replace(/\.html?$/i,''))}</h3><p>${esc(PROJECTS_CFG.folder+'/'+n)}</p><span class="quick-link">OPEN PROJECT ↗</span></a>`).join(''));
  const pill=document.querySelector('[data-project-count]'); if(pill) pill.textContent=`PROJECTS / ${names.length}`;
}
loadProjects();
