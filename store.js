/* Shared progress for all games. One record per player, kept in this phone's browser storage.
   Games call KK.rec('<game>') to get that game's record for the current player, then KK.save(). */
(function(){
  const KEY='kuku-ja-v1';
  let db=null;
  try{db=JSON.parse(localStorage.getItem(KEY));}catch(e){}
  if(!db||!db.players)db={players:[],cur:null,rec:{}};
  const write=()=>{try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){}};
  /* saving also checks the rank: if the player moved up, show the "rank up" screen */
  const save=()=>{write();try{const p=KK.player();if(!p)return;const now=KK.rankOf(p.id);if(now<(p.rank||21)){const from=p.rank||21;p.rank=now;write();KK.rankUp(now,from);}}catch(e){}};
  const COLORS=['#c8102e','#e0a100','#2fa86b','#4aa3df','#a66cff','#ff7a59','#111111','#d94f9a'];
  const sum=o=>Object.values(o||{}).reduce((a,b)=>a+(+b||0),0);
  const cnt=o=>Object.values(o||{}).filter(Boolean).length;
  /* ★ per game: what can be earned, and what this player has */
  const GAMES=[
    {id:'whatis',name:'かけ算ってなに？',path:'what-is/index.html',max:18,stars:r=>sum(r.lv)},
    {id:'build',name:'九九をつくろう',path:'build-table/index.html',max:18,stars:r=>cnt(r.done)+cnt(r.fast)},
    {id:'cards',name:'カードゲーム',path:'cards/index.html',max:12,stars:r=>sum(r.lv)},
    {id:'split',name:'分けて考えよう',path:'split-dots/index.html',max:14,stars:r=>cnt(r.fin)+cnt(r.two)},
    {id:'secrets',name:'九九表のひみつ',path:'secrets/index.html',max:18,stars:r=>sum(r.lv)}
  ];
  /* Games open one after another, in the order of the textbook:
     What is × first; Build the Table when What is × is finished; Card game when the 2, 5, 3 and 4 tables are built;
     Split the Dots, Table secrets and the medal challenge when all nine tables are built. */
  const builtAll=R=>[1,2,3,4,5,6,7,8,9].every(t=>(R.build||{}).done&&R.build.done[t]);
  const OPEN={
    whatis:()=>true,
    build:R=>[1,2,3].every(i=>((R.whatis||{}).lv||{})[i]>=6),
    cards:R=>[2,5,3,4].every(t=>(R.build||{}).done&&R.build.done[t]),
    split:builtAll, secrets:builtAll, medal:builtAll
  };
  const NEED={build:'「かけ算ってなに？」をおえるとひらくよ',cards:'5・2・3・4のだんをつくるとひらくよ',split:'九九をぜんぶつくるとひらくよ',secrets:'九九をぜんぶつくるとひらくよ',medal:'九九をぜんぶつくるとひらくよ'};
  /* Ranks 15 (first) to 1 (top), like abacus grades. Stars from any game count, so a child can start anywhere.
     One session reaches the first rank (15) at most; later ranks come slowly. From rank 14 the stars must come from at least 2 games, from rank 10 from at least 3,
     and from rank 5 every game needs at least 3 stars, so one game alone is not enough. */
  const RANKS=[[15,2],[14,8],[13,13],[12,18],[11,23],[10,28],[9,33],[8,38],[7,44],[6,50],[5,56],[4,62],[3,68],[2,74],[1,79]];
  const RULE=r=>r<=5?{each:3}:r<=10?{games:3}:r<=14?{games:2}:{};
  /* the medal game is not counted in stars: it gives bronze, silver and gold medals */
  const MEDALS=['','銅','銀','金'];
  const KK={
    db,save,COLORS,GAMES,MEDALS,
    RANKS,
    rankOf(id){const t=KK.total(id),per=GAMES.map(g=>KK.starsOf(id,g.id));let best=21;
      for(const [r,need] of RANKS){const R=RULE(r);if(t<need)break;if(R.games&&per.filter(x=>x>0).length<R.games)break;if(R.each&&per.some(x=>x<R.each))break;best=r;}
      return best;},
    nextOf(id){const cur=KK.rankOf(id),nx=RANKS.find(([r])=>r===cur-1)||(cur===21?RANKS[0]:null);if(!nx)return null;
      const [r,need]=nx,t=KK.total(id),per=GAMES.map(g=>KK.starsOf(id,g.id)),R=RULE(r);
      const gap=Math.max(0,need-t);let block='';
      if(R.games&&per.filter(x=>x>0).length<R.games)block=`${R.games}つのゲームで★をとろう`;
      if(R.each&&per.some(x=>x<R.each))block=`どのゲームでも★を${R.each}こずつとろう`;
      const prevNeed=(RANKS.find(([q])=>q===cur)||[0,0])[1];
      return{rank:r,need,gap,block,frac:Math.max(0,Math.min(1,(t-prevNeed)/Math.max(1,need-prevNeed)))};},
    badge(r,size){size=size||44;const t=r>20?'–':r;const col=r<=4?'#ffb703':r<=8?'#a66cff':r<=12?'#4aa3df':'#2fa86b';
      return`<svg viewBox="0 0 48 54" width="${size}" height="${size*54/48}" aria-label="${r>20?'まだ級なし':r+'級'}"><path d="M24 2L45 10V28C45 41 35 49 24 52C13 49 3 41 3 28V10Z" fill="${col}" stroke="rgba(0,0,0,.18)" stroke-width="2"/><path d="M24 7L40 13V28C40 38 32 44 24 47C16 44 8 38 8 28V13Z" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.5"/><text x="24" y="${String(t).length>1?33:34}" text-anchor="middle" font-family="Fredoka,'M PLUS Rounded 1c',system-ui,sans-serif" font-weight="600" font-size="${String(t).length>1?18:21}" fill="#fff">${t}</text></svg>`;},
    rankUp(now,from){
      const p=KK.player();const o=document.createElement('div');o.className='kkrank';
      const name=p?p.name.replace(/[<>&"]/g,''):'';
      o.innerHTML=`<div class="kkr-box"><p class="kkr-top">${from>20?'はじめての級！':KK.rankName(now)!==KK.rankName(from)?KK.rankName(now)+'になった！':'級が上がった！'}</p><div class="kkr-b">${KK.badge(now,120)}</div><p class="kkr-t">${now}級</p><p class="kkr-nm">${KK.rankName(now)}</p>${name?`<p class="kkr-n">${name}</p>`:''}<p class="kkr-s">${now>1?`つぎは ${now-1}級 · ${KK.rankName(now-1)}`:'いちばん上の級になった！'}</p><p class="kkr-tap">タップしてつづける</p></div>`;
      if(!document.getElementById('kkr-css')){const s=document.createElement('style');s.id='kkr-css';s.textContent=`.kkrank{position:fixed;top:0;right:0;bottom:0;left:0;z-index:60;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle,#fff8df 0%,#ffe6a6 45%,#14202b 100%);cursor:pointer;font-family:Fredoka,'M PLUS Rounded 1c',system-ui,sans-serif;text-align:center;color:#273449}.kkr-top{margin:0;font:800 18px Nunito,'M PLUS Rounded 1c',system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#b47b00}.kkr-t{margin:4px 0 0;font-weight:600;font-size:clamp(40px,12vw,60px);line-height:1}.kkr-nm{margin:2px 0 0;font-weight:600;font-size:26px;color:#ce1126}.kkr-n{margin:4px 0 0;font-weight:600;font-size:28px;color:#62708a}.kkr-s{margin:10px 0 0;font:700 16px Nunito,'M PLUS Rounded 1c',system-ui,sans-serif;color:#62708a}.kkr-tap{margin:14px 0 0;font:700 14px Nunito,'M PLUS Rounded 1c',system-ui,sans-serif;color:#fff;opacity:.9}@media(prefers-reduced-motion:no-preference){.kkr-b{animation:kkrIn .9s cubic-bezier(.2,1.6,.4,1) both}@keyframes kkrIn{from{transform:scale(.2) rotate(-200deg);opacity:0}to{transform:none;opacity:1}}.kkr-t,.kkr-n{animation:kkrUp .5s .45s both}@keyframes kkrUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}}`;document.head.appendChild(s);}
      const show=()=>{document.body.appendChild(o);
        try{KK.JS.hyoshigi();}catch(e){}
        try{const a=new (window.AudioContext||window.webkitAudioContext)();[523,659,784,1047,1319].forEach((f,i)=>{const os=a.createOscillator(),g=a.createGain(),t=a.currentTime+.5+i*.12;os.type='triangle';os.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.3);os.connect(g).connect(a.destination);os.start(t);os.stop(t+.35);});}catch(e){}
        let ok=false;setTimeout(()=>ok=true,1200);o.addEventListener('click',()=>{if(ok)o.remove();});};
      /* wait a moment so the game's own "well done" shows first */
      setTimeout(show,1800);
    },
    /* first visit to a game: its animal says what to do, then flies away */
    INTRO:{
      whatis:{who:'モモンガのモモ',title:'かけ算ってなに？',goal:'× のいみを見つけよう。',how:['1つ分の数は同じかな？','同じ数ずつ分けてみよう。','× をつかって式に書こう。'],bye:'きみならできる'},
      build:{who:'タンチョウのツル子',title:'九九をつくろう',goal:'九九を1つずつつくっていこう。',how:['上でだんをえらぼう。','1つ分をふやそう。','新しい答えを見つけよう。'],bye:'ぜんぶつくろう'},
      cards:{who:'カエルのケロスケ',title:'カードゲーム',goal:'九九カードであそぼう。',how:['どっちが大きい？：大きいカードをえらぶ。','同じ答え：答えが同じカードを2まい見つける。','2人で：友だちと先に5点とったら勝ち。'],bye:'楽しんでね'},
      split:{who:'ニホンザルのモンタ',title:'分けて考えよう',goal:'むずかしい九九を、知っている九九2つに分けよう。',how:['ボールのあいだをタップして分ける。','赤の部分と黄色の部分を考える。','たして答えを出す。'],bye:'分けてみよう'},
      secrets:{who:'キツネのコン',title:'九九表のひみつ',goal:'九九表にかくれたひみつを見つけよう。',how:['ふえ方：かける数が1ふえると、答えはいくつふえる？','入れかえ：3×4 と 4×3 は同じ答え。','さがそう：九九表で答えを見つける。'],bye:'ぜんぶ見つけよう'},
      medal:{who:'フクロウのホー先生',title:'メダルにちょうせん',goal:'九九に答えてメダルをとろう。',how:['銅：30もん正かいでとれる。ハートは3つ。','銀と金：時間せいげんあり、まちがえたらおわり！','数字のボタンで答えを入れよう。'],bye:'金をめざせ'},
      medal2:{who:'フクロウのホー先生',title:'銀メダルのちょうせん',goal:'ここからがほんばんだ！',how:['81もん。','1回まちがえたら、さいしょから。','時間せいげんあり：8びょうから、だんだん速くなる。'],bye:'銀をめざせ'},
      medal3:{who:'フクロウのホー先生',title:'金メダルのちょうせん',goal:'金がとれるのは九九の名人だけ！',how:['81もん。まちがいはゆるされない。','時間は5びょうからスタート。','さいごはたったの2びょう！'],bye:'金をめざせ'}
    },
    intro(game,force,done){
      const I=KK.INTRO[game];if(!I)return false;
      const p=KK.player(),box=p?(p.intro||(p.intro={})):(db.introGuest||(db.introGuest={}));
      if(box[game]&&!force)return false;
      const name=p?p.name.replace(/[<>&"]/g,''):'';
      const calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
      const src=document.getElementById('bird');
      const pet=src?src.outerHTML.replace(/\sid="bird"/,'').replace(/class="[^"]*"/,'class="kki-pet"'):'';
      if(!document.getElementById('kki-css')){const s=document.createElement('style');s.id='kki-css';s.textContent=`
.kki{position:fixed;top:0;right:0;bottom:0;left:0;z-index:55;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(20,32,43,.55);font-family:Nunito,'M PLUS Rounded 1c',system-ui,sans-serif;color:#273449;overflow:hidden;transition:background .5s}
.kki.out{background:rgba(20,32,43,0)}
.kki-card{position:relative;width:min(380px,100%);background:#fff;border-radius:24px;padding:74px 20px 18px;box-shadow:0 12px 40px rgba(0,0,0,.3);text-align:left}
.kki-petbox{position:absolute;left:50%;top:-70px;width:130px;height:130px;margin-left:-65px}
.kki-pet{width:130px;height:130px;display:block}
.kki-who{margin:0;text-align:center;font-weight:800;font-size:14px;color:#62708a}
.kki-hi{margin:2px 0 0;text-align:center;font:600 26px Fredoka,'M PLUS Rounded 1c',system-ui,sans-serif;line-height:1.15}
.kki-goal{margin:8px 0 10px;text-align:center;font-weight:700;font-size:17px}
.kki ol{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:8px}
.kki li{display:flex;gap:10px;align-items:center;font-weight:700;font-size:16px;line-height:1.3;background:#f3f6fa;border-radius:14px;padding:8px 10px}
.kki li b{flex:none;width:28px;height:28px;border-radius:14px;background:#4aa3df;color:#fff;display:flex;align-items:center;justify-content:center;font:600 16px Fredoka,'M PLUS Rounded 1c',system-ui,sans-serif}
.kki-go{display:block;width:100%;min-height:56px;border:0;border-radius:18px;background:#2fa86b;color:#fff;font:600 24px Fredoka,'M PLUS Rounded 1c',system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 0 #1f7a4c}
.kki-go:active{transform:translateY(3px);box-shadow:0 1px 0 #1f7a4c}
.kki-bye{position:absolute;left:0;right:0;top:34%;text-align:center;font:600 clamp(34px,10vw,52px) Fredoka,'M PLUS Rounded 1c',system-ui,sans-serif;color:#fff;text-shadow:0 3px 0 #e85d04,0 6px 18px rgba(0,0,0,.35);pointer-events:none;opacity:0}
.kki-bye small{display:block;font-size:.55em}
.kki-fly{position:absolute;width:130px;height:130px;pointer-events:none}
.kki-field{position:absolute;left:0;right:0;bottom:0;background:repeating-linear-gradient(90deg,#5fae4f 0 60px,#6dbb5d 60px 120px);border-top:4px solid #fff}
.kki-goal{position:absolute}
.kki-sball{position:absolute;width:30px;height:30px;pointer-events:none}
.kki-try{position:absolute;left:0;right:0;top:16%;text-align:center;font:700 clamp(70px,24vw,130px) Fredoka,'M PLUS Rounded 1c',system-ui,sans-serif;color:#ffb703;text-shadow:0 5px 0 #ce1126,0 10px 24px rgba(0,0,0,.4);pointer-events:none;opacity:0}
.kki-bit{position:absolute;width:12px;height:12px;border-radius:3px;pointer-events:none}
@media(prefers-reduced-motion:no-preference){
.kki-card{animation:kkiCard .45s .15s cubic-bezier(.2,1.4,.4,1) both}
.kki-petbox{animation:kkiDrop .8s cubic-bezier(.3,1.6,.5,1) both}
.kki-pet{animation:kkiBob 1.6s 1s ease-in-out infinite}
.kki li{animation:kkiUp .35s both}.kki li:nth-child(1){animation-delay:.5s}.kki li:nth-child(2){animation-delay:.75s}.kki li:nth-child(3){animation-delay:1s}
.kki-go{animation:kkiUp .35s 1.25s both}
@keyframes kkiCard{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@keyframes kkiDrop{0%{transform:translateY(-110vh) rotate(-30deg)}100%{transform:none}}
@keyframes kkiBob{0%,100%{transform:none}50%{transform:translateY(-6px) rotate(4deg)}}
@keyframes kkiUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
}`;document.head.appendChild(s);}
      const o=document.createElement('div');o.className='kki';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-label',I.title);
      o.innerHTML=`<div class="kki-card"><div class="kki-petbox">${pet}</div><p class="kki-who">${I.who}</p><p class="kki-hi">${name?`${name}、ようこそ！`:'ようこそ！'}<br>${I.title}</p><p class="kki-goal">${I.goal}</p><ol>${I.how.map((h,i)=>`<li><b>${i+1}</b><span>${h}</span></li>`).join('')}</ol><button class="kki-go" type="button">はじめよう！</button></div>`;
      document.body.appendChild(o);
      const tone=(seq,type)=>{try{const a=KK._ac||(KK._ac=new (window.AudioContext||window.webkitAudioContext)());seq.forEach(([f,d,f2],i)=>{const os=a.createOscillator(),g=a.createGain(),t=a.currentTime+i*.09;os.type=type||'triangle';os.frequency.setValueAtTime(f,t);if(f2)os.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.14,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+d);os.connect(g).connect(a.destination);os.start(t);os.stop(t+d+.05);});}catch(e){}};
      const go=o.querySelector('.kki-go');go.focus({preventScroll:true});
      go.addEventListener('click',()=>{
        box[game]=1;write();go.disabled=true;
        const card=o.querySelector('.kki-card'),pb=o.querySelector('.kki-petbox'),r=pb.getBoundingClientRect();
        if(calm){o.remove();done&&done();return;}
        /* a soccer goal: the animal dribbles the ball, shoots it into the net, then runs off */
        const W=innerWidth,H=innerHeight,FH=Math.min(260,H*.36),LINE=W*.8;
        const ball=KK.BALL(30);
        const field=document.createElement('div');field.className='kki-field';field.style.height=FH+'px';
        const gy=H-FH*.55-110,gTop=(gy-10)-(H-FH);
        let net='';for(let k=1;k<6;k++)net+=`M${k*15} 6V128M6 ${k*22}H90`;
        field.innerHTML=`<svg class="kki-goal" style="left:${LINE}px;top:${gTop}px" viewBox="0 0 96 132" width="96" height="132"><path d="${net}" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/><path d="M4 132V4H92V132" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></svg>`;
        o.appendChild(field);
        card.animate([{transform:'none',opacity:1},{transform:'scale(.7) translateY(40px)',opacity:0}],{duration:350,easing:'ease-in',fill:'forwards'});
        field.animate([{transform:'translateY(100%)'},{transform:'none'}],{duration:400,delay:150,easing:'ease-out',fill:'both'});
        pb.style.visibility='hidden';
        const fly=document.createElement('div');fly.className='kki-fly';fly.innerHTML=pet;
        fly.style.left='0px';fly.style.top='0px';o.appendChild(fly);
        const X=x=>x-65,KX=W*.5;
        fly.animate([
          {transform:`translate(${r.left}px,${r.top}px)`},
          {transform:`translate(${X(W*.08)}px,${gy}px) scale(.9)`,offset:.12},
          {transform:`translate(${X(W*.18)}px,${gy-18}px) scale(.9)`,offset:.2},
          {transform:`translate(${X(W*.3)}px,${gy}px) scale(.9)`,offset:.28},
          {transform:`translate(${X(W*.4)}px,${gy-18}px) scale(.9)`,offset:.36},
          {transform:`translate(${X(KX)}px,${gy}px) scale(.9) rotate(-14deg)`,offset:.44},
          {transform:`translate(${X(KX)}px,${gy}px) scale(.9) rotate(0deg)`,offset:.5},
          {transform:`translate(${X(KX)}px,${gy-70}px) scale(1) rotate(-10deg)`,offset:.6},
          {transform:`translate(${X(KX)}px,${gy}px) scale(.9) rotate(0deg)`,offset:.7},
          {transform:`translate(${X(KX)}px,${gy-50}px) scale(1) rotate(10deg)`,offset:.78},
          {transform:`translate(${W+60}px,${gy-140}px) scale(.8) rotate(20deg)`}
        ],{duration:3400,easing:'linear',fill:'forwards'});
        const bl=document.createElement('div');bl.className='kki-sball';bl.innerHTML=ball;bl.style.left='0px';bl.style.top='0px';o.appendChild(bl);
        const fy=gy+92,B=x=>x-15;
        bl.animate([
          {transform:`translate(${B(W*.1)}px,${fy}px) rotate(0deg)`,opacity:0},
          {transform:`translate(${B(W*.13)}px,${fy}px) rotate(180deg)`,opacity:1,offset:.12},
          {transform:`translate(${B(W*.25)}px,${fy}px) rotate(540deg)`,opacity:1,offset:.24},
          {transform:`translate(${B(W*.36)}px,${fy}px) rotate(900deg)`,opacity:1,offset:.34},
          {transform:`translate(${B(KX+38)}px,${fy}px) rotate(1260deg)`,opacity:1,offset:.44},
          {transform:`translate(${B((KX+LINE)/2+30)}px,${fy-90}px) rotate(1700deg)`,opacity:1,offset:.48},
          {transform:`translate(${B(LINE+60)}px,${gy+20}px) rotate(2100deg)`,opacity:1,offset:.52},
          {transform:`translate(${B(LINE+56)}px,${fy}px) rotate(2200deg)`,opacity:1,offset:.6},
          {transform:`translate(${B(LINE+56)}px,${fy}px) rotate(2200deg)`,opacity:1}
        ],{duration:3400,easing:'linear',fill:'forwards'});
        const g=field.querySelector('.kki-goal');setTimeout(()=>g&&g.animate([{transform:'none'},{transform:'scale(1.08,1.04)'},{transform:'none'}],{duration:400,iterations:2}),1770);
        setTimeout(()=>tone([[300,.12,120]],'sine'),1500);
        const step=(i)=>setTimeout(()=>tone([[180,.06]],'square'),450+i*160);for(let i=0;i<7;i++)step(i);
        const crowd=()=>{try{const a=KK._ac||(KK._ac=new (window.AudioContext||window.webkitAudioContext)()),n=a.sampleRate*1.6,bf=a.createBuffer(1,n,a.sampleRate),d=bf.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),t=a.currentTime;s.buffer=bf;f.type='bandpass';f.frequency.value=900;f.Q.value=.6;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.25,t+.25);g.gain.exponentialRampToValueAtTime(.0001,t+1.6);s.connect(f).connect(g).connect(a.destination);s.start(t);}catch(e){}};
        const big=document.createElement('div');big.className='kki-try';big.textContent='ゴール！';o.appendChild(big);
        big.animate([{opacity:0,transform:'scale(.2) rotate(-12deg)'},{opacity:1,transform:'scale(1.25) rotate(-6deg)',offset:.25},{opacity:1,transform:'scale(1) rotate(-6deg)',offset:.8},{opacity:0,transform:'scale(1.3) rotate(-6deg)'}],{duration:1300,delay:1750,fill:'both'});
        const bye=document.createElement('div');bye.className='kki-bye';bye.innerHTML=`${name?name+'、':''}${I.bye}！<small>がんばってね！</small>`;o.appendChild(bye);
        bye.animate([{opacity:0,transform:'scale(.3)'},{opacity:1,transform:'scale(1.1)',offset:.3},{opacity:1,transform:'scale(1)',offset:.8},{opacity:0,transform:'scale(1.2)'}],{duration:1500,delay:2950,fill:'both'});
        setTimeout(()=>{crowd();tone([[523,.25],[659,.25],[784,.25],[1047,.5]]);
          const cols=['#ce1126','#ffb703','#000','#fff','#2fa86b','#4aa3df'];
          for(let i=0;i<50;i++){const b=document.createElement('i');b.className='kki-bit';b.style.background=cols[i%cols.length];b.style.left=LINE+'px';b.style.top=(gy+70)+'px';if(i%3===0)b.style.borderRadius='50%';o.appendChild(b);
            const a=-Math.PI*Math.random(),d=120+Math.random()*Math.max(W,H)*.45;
            b.animate([{transform:'translate(0,0) rotate(0)',opacity:1},{transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d+200}px) rotate(${Math.random()*720}deg)`,opacity:0}],{duration:1400+Math.random()*900,delay:Math.random()*300,easing:'cubic-bezier(.2,.7,.4,1)',fill:'both'});}
        },1770);
        setTimeout(()=>o.classList.add('out'),4200);
        setTimeout(()=>{o.remove();done&&done();},4700);
      });
      return true;
    },
    /* sports names for the ranks */
    rankName(r){const N=['レジェンド','代表キャプテン','代表のエース','日本代表','キャプテン','得点王','エース','ストライカー','ドリブラー','レギュラー','スタメン','交代選手','ベンチ入り','練習生','ルーキー'];return r>20?'':N[r-1]||'';},
    /* a correct answer scores a try: a small pop and 4 points in the top bar */
    pts:0,
    tryPop(){
      KK.pts+=1;
      const bar=document.querySelector('.kkbar');let pill=document.querySelector('.kkpts');
      if(bar&&!pill){pill=document.createElement('b');pill.className='kkpts';bar.insertBefore(pill,bar.lastChild);}
      if(pill){pill.innerHTML=`${KK.BALL(18)}<span>${KK.pts}</span>`;pill.animate&&pill.animate([{transform:'scale(1.35)'},{transform:'none'}],{duration:350});}
      if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      const t=document.createElement('div');t.className='kktry';t.innerHTML=`${KK.BALL(26)}ゴール！ <small>+1</small>`;document.body.appendChild(t);
      const a=t.animate([{opacity:0,transform:'translate(-50%,10px) scale(.6) rotate(-6deg)'},{opacity:1,transform:'translate(-50%,0) scale(1.1) rotate(-6deg)',offset:.25},{opacity:1,transform:'translate(-50%,-10px) scale(1) rotate(-6deg)',offset:.7},{opacity:0,transform:'translate(-50%,-34px) scale(.9) rotate(-6deg)'}],{duration:900,easing:'ease-out'});
      a.onfinish=()=>t.remove();
    },
    BALL(w){return`<svg viewBox="0 0 40 40" width="${w}" height="${w}" aria-hidden="true" style="flex:none"><circle cx="20" cy="20" r="18" fill="#fff" stroke="#222" stroke-width="2"/><path d="M20 13l6.7 4.9-2.6 7.9h-8.2l-2.6-7.9z" fill="#222"/><path d="M20 13V3.5M26.7 17.9l8.6-3M24.1 25.8l5.3 7.2M15.9 25.8l-5.3 7.2M13.3 17.9l-8.6-3" stroke="#222" stroke-width="2"/></svg>`;},
    NEED,
    isOpen(id,game){return !!db.openAll||OPEN[game]((db.rec[id])||{});},
    openAll(on){db.openAll=!!on;write();},
    medalOf(id){return(((db.rec[id]||{}).medal)||{}).medal||0;},
    bestOf(id){return(((db.rec[id]||{}).medal)||{}).best||0;},
    player(){return db.players.find(p=>p.id===db.cur)||null;},
    choose(id){db.cur=id;save();},
    add(name,color){const id='p'+Date.now().toString(36);db.players.push({id,name:name.slice(0,14),color});db.rec[id]={};db.cur=id;save();return id;},
    remove(id){db.players=db.players.filter(p=>p.id!==id);delete db.rec[id];if(db.cur===id)db.cur=null;save();},
    rec(game){KK._g=game;const id=db.cur||'guest';db.rec[id]=db.rec[id]||{};return db.rec[id][game]=db.rec[id][game]||{};},
    starsOf(id,game){const r=((db.rec[id]||{})[game])||{};const g=GAMES.find(x=>x.id===game);return Math.min(g.max,g.stars(r));},
    total(id){return GAMES.reduce((a,g)=>a+KK.starsOf(id,g.id),0);},
    /* a small bar at the top of each game: Home, and who is playing */
    bar(){
      const p=KK.player(),el=document.createElement('div');el.className='kkbar';
      el.innerHTML=`<a href="../index.html" aria-label="ホーム"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M3 11l9-7l9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" fill="currentColor"/></svg>ホーム</a><span>${p?`<i style="background:${p.color}"></i>${p.name.replace(/[<>&]/g,'')}${KK.medalOf(p.id)?` <b style="display:inline-block;width:14px;height:14px;border-radius:7px;background:${['','#cd7f32','#9aa5b1','#ffb703'][KK.medalOf(p.id)]}" title="${KK.MEDALS[KK.medalOf(p.id)]} medal"></b>`:''}`:'ゲスト'}</span>`;
      const w=document.querySelector('.wrap');w.insertBefore(el,w.firstChild);
      const s=document.createElement('style');s.textContent=`.kkbar{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 8px;font:700 15px Nunito,'M PLUS Rounded 1c',system-ui,sans-serif}.kkbar a{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 12px;border-radius:18px;background:var(--card);border:2px solid var(--line);color:var(--ink);text-decoration:none}.kkbar span{display:inline-flex;align-items:center;gap:6px;color:var(--soft)}.kkbar i{width:12px;height:12px;border-radius:6px;display:inline-block}.kkpts{display:inline-flex;align-items:center;gap:4px;margin-left:auto;margin-right:8px;padding:2px 10px;border-radius:14px;background:#fff4d6;color:#8a5a00;font:600 16px Fredoka,'M PLUS Rounded 1c',system-ui,sans-serif}.kktry{position:fixed;left:50%;top:22%;z-index:50;display:flex;align-items:center;gap:6px;padding:6px 16px;border-radius:22px;background:#ffb703;color:#fff;font:700 28px Fredoka,'M PLUS Rounded 1c',system-ui,sans-serif;text-shadow:0 2px 0 #ce1126;box-shadow:0 6px 16px rgba(0,0,0,.2);pointer-events:none;opacity:0}.kktry small{font-size:18px}@media(max-width:819px){.kkbar{flex:none;margin:0 0 6px;font-size:14px}.kkbar a{min-height:32px}}`;
      document.head.appendChild(s);
      if(KK._g)setTimeout(()=>KK.intro(KK._g),350);
    }
  };
  window.KK=KK;
  /* ---- debug mode (for the teacher testing the app) ----
     Turn on: add ?debug=1 to the address. Turn off: ?debug=0 or the button in the panel.
     A small DEBUG button then shows on every page. */
  try{const m=/[?&]debug=([01])/.exec(location.search);if(m){db.debug=m[1]==='1';write();}}catch(e){}
  const dbgExtra=[];
  KK.dbgAdd=(label,fn)=>{dbgExtra.push([label,fn]);};
  function dbgPanel(){
    const p=KK.player(),R=p?(db.rec[p.id]||(db.rec[p.id]={})):null;
    const full={whatis:()=>({lv:{1:6,2:6,3:6}}),build:()=>{const d={};for(let t=1;t<=9;t++)d[t]=1;return{done:{...d},fast:{...d}};},cards:()=>({lv:{1:6,2:6,3:6}}),split:()=>{const d={};for(let t=3;t<=9;t++)d[t]=1;return{fin:{...d},two:{...d}};},secrets:()=>({lv:{1:6,2:6,3:6}})};
    const o=document.createElement('div');o.className='kkd';
    const btn=(id,t)=>`<button type="button" data-d="${id}">${t}</button>`;
    o.innerHTML=`<div class="kkd-box"><h3>デバッグ${p?' · '+p.name.replace(/[<>&]/g,''):''}</h3>
<p>${btn('open',db.openAll?'ゲームを教科書の順にもどす':'ゲームをぜんぶひらく')}${btn('intro','説明をもう一度出す')}</p>
${p?`<h4>★をまんたんにする</h4><p>${GAMES.map(g=>btn('fill:'+g.id,g.name)).join('')}${btn('fill:all','ぜんぶのゲーム')}</p>
<h4>メダル</h4><p>${btn('medal:0','なし')}${btn('medal:1','銅')}${btn('medal:2','銀')}${btn('medal:3','金')}</p>
<p>${btn('clear','この名前の記録を消す')}</p>`:'<p>先に名前をえらんでください。</p>'}
${dbgExtra.length?`<h4>この画面</h4><p>${dbgExtra.map((x,i)=>btn('x:'+i,x[0])).join('')}</p>`:''}
<p>${btn('off','デバッグをオフ')}${btn('close','とじる')}</p></div>`;
    document.body.appendChild(o);
    o.addEventListener('click',e=>{
      const b=e.target.closest('[data-d]');if(!b){if(e.target===o)o.remove();return;}
      const [a,v]=b.dataset.d.split(':');
      if(a==='close'){o.remove();return;}
      if(a==='x'){o.remove();dbgExtra[+v][1]();return;}
      if(a==='open')db.openAll=!db.openAll;
      if(a==='intro'){if(p)p.intro={};db.introGuest={};}
      if(a==='fill'){(v==='all'?GAMES.map(g=>g.id):[v]).forEach(id=>{R[id]=Object.assign(R[id]||{},full[id]());});}
      if(a==='medal'){R.medal=R.medal||{};R.medal.medal=+v;if(+v===3&&!R.medal.goldDate)R.medal.goldDate=new Date().toISOString().slice(0,10);}
      if(a==='clear'){db.rec[p.id]={};p.rank=21;p.seen={};p.intro={};}
      if(a==='off')db.debug=false;
      write();if(a!=='clear')KK.save();
      location.reload();
    });
  }
  function dbgButton(){
    if(!db.debug||document.querySelector('.kkd-btn'))return;
    const s=document.createElement('style');s.textContent=`.kkd-btn{position:fixed;left:calc(10px + env(safe-area-inset-left));bottom:calc(14px + env(safe-area-inset-bottom));z-index:80;min-height:44px;padding:8px 16px;border-radius:22px;border:0;background:#c00;color:#fff;font:700 16px system-ui,sans-serif;box-shadow:0 4px 12px rgba(0,0,0,.3);cursor:pointer}
.kkd-btn.top{left:50%;transform:translateX(-50%);bottom:auto;top:calc(6px + env(safe-area-inset-top));min-height:36px;padding:5px 14px;font-size:14px}
.kkd{position:fixed;top:0;right:0;bottom:0;left:0;z-index:81;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}
.kkd-box{width:min(460px,100%);max-height:85vh;overflow:auto;background:#fff;border-radius:16px 16px 0 0;padding:12px 14px 16px;font:14px system-ui,sans-serif;color:#222}
.kkd h3{margin:0 0 6px;color:#c00}.kkd h4{margin:10px 0 4px;font-size:13px;color:#555}.kkd p{margin:4px 0;display:flex;flex-wrap:wrap;gap:6px}
.kkd button{padding:8px 10px;border-radius:10px;border:1px solid #bbb;background:#f6f6f6;font:600 13px system-ui,sans-serif;cursor:pointer}`;
    document.head.appendChild(s);
    const b=document.createElement('button');b.className='kkd-btn'+(document.getElementById('games')?'':' top');b.type='button';b.textContent='デバッグ';b.onclick=dbgPanel;document.body.appendChild(b);
  }

  /* ---- Japan touches: the season (owl's outfit and a few pictures at the edges) and Japanese sounds ----
     Spring Apr-May sakura, summer Jun-Aug festival fireworks, autumn Sep-Nov maple leaves, winter Dec-Mar snow.
     For testing, ?season=spring|summer|autumn|winter in the address picks one. */
  KK.season=()=>{try{const m=/[?&]season=(spring|summer|autumn|winter)/.exec(location.search);if(m)return m[1];}catch(e){}
    const n=new Date().getMonth()+1;return n>=4&&n<=5?'spring':n>=6&&n<=8?'summer':n>=9&&n<=11?'autumn':'winter';};
  KK.ACC={spring:'<g><circle cx="58" cy="17" r="3" fill="#ffc2d4"/><circle cx="62.5" cy="20" r="3" fill="#ffc2d4"/><circle cx="61" cy="25" r="3" fill="#ffc2d4"/><circle cx="55.5" cy="25" r="3" fill="#ffc2d4"/><circle cx="54" cy="20" r="3" fill="#ffc2d4"/><circle cx="58.2" cy="21.4" r="1.6" fill="#f2a93b"/></g>',summer:'<g><path d="M18 22Q40 14 62 22L62 27Q40 19 18 27Z" fill="#fff" stroke="#e63946" stroke-width="1"/><circle cx="40" cy="20" r="3.2" fill="#e63946"/><path d="M60 24l8-3M60 26l8 2" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>',autumn:'<g transform="translate(56 14) rotate(20)"><path d="M0 -8L2 -3L7 -5L5 0L9 2L4 3L5 8L0 5L-5 8L-4 3L-9 2L-5 0L-7 -5L-2 -3Z" fill="#e8582a"/><path d="M0 5V11" stroke="#a33a18" stroke-width="1.4"/></g>',winter:'<g><path d="M20 48Q40 56 60 48L60 54Q40 62 20 54Z" fill="#e63946"/><path d="M50 52L54 68L60 66L56 52Z" fill="#e63946"/><path d="M54 66l1 4M57 65l1 4" stroke="#e63946" stroke-width="1.6"/><path d="M26 51.5L30 53M34 54L38 55M42 55L46 54M50 53L54 51.5" stroke="#fff" stroke-width="1.6" opacity=".7"/></g>'};
  const MOTIF={
    spring:c=>`<svg viewBox="-10 -10 20 20"><g fill="${c?'#ffc2d4':'#ffd9e4'}">${[0,72,144,216,288].map(a=>`<ellipse cx="0" cy="-5" rx="3.4" ry="4.6" transform="rotate(${a})"/>`).join('')}</g><circle r="2" fill="#f7a8bf"/></svg>`,
    summer:c=>`<svg viewBox="-10 -10 20 20"><g stroke="${c?'#ffb703':'#ff8fa3'}" stroke-width="1.4" stroke-linecap="round">${[0,30,60,90,120,150,180,210,240,270,300,330].map(a=>`<path d="M0 -3.5V-8.5" transform="rotate(${a})"/>`).join('')}</g><circle r="1.6" fill="${c?'#ffb703':'#ff8fa3'}"/></svg>`,
    autumn:c=>`<svg viewBox="-10 -10 20 20"><path d="M0 -8L2 -3L7 -5L5 0L9 2L4 3L5 8L0 5L-5 8L-4 3L-9 2L-5 0L-7 -5L-2 -3Z" fill="${c?'#e8582a':'#f2a93b'}"/><path d="M0 5V10" stroke="#a33a18" stroke-width="1"/></svg>`,
    winter:c=>`<svg viewBox="-10 -10 20 20"><g stroke="${c?'#9cc7e6':'#b9d8ee'}" stroke-width="1.5" stroke-linecap="round">${[0,60,120].map(a=>`<path d="M0 -8V8M-2.5 -6L0 -3.5L2.5 -6M-2.5 6L0 3.5L2.5 6" transform="rotate(${a})"/>`).join('')}</g></svg>`
  };
  function seasonDress(){
    const sn=KK.season();
    document.querySelectorAll('svg .acc').forEach(g=>{if(!g.firstChild)g.innerHTML=KK.ACC[sn];});
    if(document.getElementById('kkseason'))return;
    const P=[[3,7,26],[91,5,22],[95,24,18],[2,33,18],[94,52,24],[3,62,20],[92,82,20],[4,90,24]];
    const calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    const o=document.createElement('div');o.id='kkseason';o.setAttribute('aria-hidden','true');
    o.innerHTML=`<style>#kkseason{position:fixed;top:0;right:0;bottom:0;left:0;pointer-events:none;z-index:-1}#kkseason i{position:absolute;display:block;opacity:.55}#kkseason svg{width:100%;height:100%;display:block}${calm?'':'#kkseason i{animation:kksw 5s ease-in-out infinite alternate}@keyframes kksw{from{transform:rotate(-12deg) translateY(0)}to{transform:rotate(12deg) translateY(6px)}}'}</style>`+P.map(([x,y,w],i)=>`<i style="left:${x}%;top:${y}%;width:${w}px;height:${w}px;margin-left:-${w/2}px;animation-delay:-${i*.7}s">${MOTIF[sn](i%2)}</i>`).join('');
    document.body.insertBefore(o,document.body.firstChild);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',seasonDress);else seasonDress();
  /* Japanese sounds: bell (right), wooden "poko" (wrong), clappers (rank up), big drum (gold) */
  KK.JS=(()=>{
    const ac=()=>{try{return KK._ac||(KK._ac=new (window.AudioContext||window.webkitAudioContext)());}catch(e){return null;}};
    const osc=(f,t0,dur,vol,type,f2)=>{const a=ac();if(!a)return;const t=a.currentTime+t0,o=a.createOscillator(),g=a.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur*.6);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+dur+.02);};
    const noise=(t0,dur,vol,freq,q,type)=>{const a=ac();if(!a)return;const t=a.currentTime+t0,n=Math.floor(a.sampleRate*dur),b=a.createBuffer(1,n,a.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);const s=a.createBufferSource();s.buffer=b;const fl=a.createBiquadFilter();fl.type=type||'bandpass';fl.frequency.value=freq;fl.Q.value=q||1;const g=a.createGain();g.gain.value=vol;s.connect(fl);fl.connect(g);g.connect(a.destination);s.start(t);};
    return{
      suzu:()=>{[0,.11].forEach((d,j)=>{[2093,2637,3136,4186].forEach((f,i)=>osc(f*(1+(j?.012:0)),d+i*.004,.42-i*.06,.07-i*.012));});},
      poko:()=>{osc(780,0,.13,.32,'sine',470);noise(0,.03,.25,1400,2);},
      hyoshigi:()=>{[0,.24].forEach(d=>{noise(d,.06,.9,2600,6);osc(1900,d,.07,.12,'triangle');});},
      taiko:(d=0)=>{osc(130,d,.7,.55,'sine',52);noise(d,.12,.6,180,1,'lowpass');}
    };
  })();
  KK.debugOn=on=>{db.debug=!!on;write();if(on)dbgButton();else{const b=document.querySelector('.kkd-btn');b&&b.remove();}};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',dbgButton);else setTimeout(dbgButton,0);
  if('serviceWorker' in navigator&&location.protocol==='https:'){
    const here=document.currentScript&&document.currentScript.src;
    if(here)navigator.serviceWorker.register(new URL('sw.js',here).href).catch(()=>{});
  }
})();
