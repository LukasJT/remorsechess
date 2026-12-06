import './board-annotations.js'
import {maxScientistElo,scientistBots,scientistPortrait,type ScientistBot} from './scientist-bots.ts'
import {puzzleAt,puzzleCount} from './puzzle-book.ts'
import {queueHandle,thinkTime} from './queue-opponent.ts'
import {ratingDistribution} from './rating-distribution.ts'
import './style.css'
import './after-hours.css'
import './workspaces.css'
import './tournaments.css'
import {retroIcon,navGroup,navLink,sectionLinks,siteHeader} from './site-navigation.ts'
import {engravedPiece} from './piece-art.ts'
import {replayStudy} from './openings.ts'
import {bishopModeLabels,introduction,rulesSummaryFor,tagline} from './official-text.ts'
import {coachLessons,coachPointer,coachText,coachTopics,type CoachTopic} from './coach.ts'
import {assignedReaction,at,file,rank,name,legal,initial,play,moodNames,inCheck,opposite,bonusIsRequired,automaticAbsolution,delayedAbsolution,officialRules,bishopModes,CURRENT_RULES,type BishopRules,type Game,type Action,type Side,type Kind,type Piece,type RulesVersion,type RuleEffect} from './rules.ts'
import type {LeaderboardEntry} from './leaderboard.ts'
import {withBishops,command,dailyDays,makeMatch,end,expire,firstMoveCancellation,remaining,presets,type Match,type Control,type Command,type DailyLobby} from './match.ts'
import {pool,countedGames,establishedRating,ratingDelta,type Rating,type RatingImpact,type RatingEvent} from './rating.ts'
import {difficulties,practiceDifficulty,type Difficulty} from './bot-levels.ts'
import {observedPracticeOdds} from './bot-calibration.ts'
import {chatPhrases,type GameChat} from './game-chat.ts'
import {tournamentDetail,tournamentIndex,tournamentLink} from './tournament-view.ts'
import {tournamentId,type TournamentSummary,type TournamentView} from './tournaments.ts'
import {avatarSize,maxAvatarBytes,playerQuery,validHandle,validPlayerNumber,type FriendAction,type FriendList,type GameInvite,type PlayerCard,type ProfileEdit} from './social.ts'
import {flag,escapeHTML as safe,friendInviteList,friendsGroups,friendsView,playerDialog,playerResults,profileEditor,profileView,type ProfilePage} from './social-view.ts'
import {minPasswordLength} from './email.ts'
import type {AdminUsers} from './admin.ts'
import type {PublicKeyCredentialCreationOptionsJSON,PublicKeyCredentialRequestOptionsJSON} from '@simplewebauthn/browser'
const root=document.querySelector<HTMLElement>('#app')!
const $=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)
const labels={p:'Pawn',n:'Knight',b:'Bishop',r:'Rook',q:'Queen',k:'King'}
const pixels={
  p:['   ###   ','  #####  ','  #####  ','   ###   ','   ###   ','  #####  ','  #####  ',' ####### ','#########'],
  n:['  ###    ',' ######  ','###### # ','### #### ','##   ####','    #####','  #######',' ####### ','#########'],
  b:['    #    ','   ###   ','  ### #  ',' ####### ','  #####  ','   ###   ','   ###   ',' ####### ','#########'],
  r:['## # # ##','#########',' ####### ','  #####  ','  #####  ','  #####  ','  #####  ',' ####### ','#########'],
  q:['#   #   #','## ### ##','#########',' ####### ','  #####  ','   ###   ','  #####  ',' ####### ','#########'],
  k:['    #    ','   ###   ','    #    ',' ## # ## ','#########',' ####### ','  #####  ',' ####### ','#########'],
}
const sprites=new Map<string,string>()
function art(kind:Kind,side:Side){
  if(prefs.pieces==='classic')return engravedPiece(kind,side)
  const key=kind+side
  if(!sprites.has(key)){
    const canvas=document.createElement('canvas')
    canvas.width=22;canvas.height=23
    const context=canvas.getContext('2d')!
    for(const outline of [true,false]){
      pixels[kind].forEach((row,y)=>[...row].forEach((mark,x)=>{
        if(mark!=='#')return
        context.fillStyle=outline?(side==='white'?'#674735':'#1f1423'):side==='white'?(y<5?'#ffe6a8':'#ecb96f'):(y<5?'#614960':'#3e2c43')
        context.fillRect(x*2+(outline?1:2),y*2+(outline?1:2),outline?4:2,outline?4:2)
      }))
    }
    sprites.set(key,canvas.toDataURL())
  }
  return '<img draggable="false" alt="" src="'+sprites.get(key)+'">'
}
const dice=['⚀','⚁','⚂','⚃','⚄','⚅']
const cap=(s:Side)=>s==='white'?'White':'Black'
const grid=Array.from({length:64},(_,i)=>(7-Math.floor(i/8))*8+i%8)
const ruleEffectText:Record<RuleEffect['kind'],string>={
  mercy:'Mercy Kill', shame:'Shamed', conversion:'Converted',
  protection:'Bishop protection', rally:'Rally the Troops!', 'bishop-capture':'Devastated', absolution:'Absolved',
}
const officialRulesVideo='https://www.tiktok.com/@bardelo_bardalini/video/7711097926713363743'
const passivePrompt='Piece absolved. You can absolve again or move any legal piece to finish your turn.'
function rulesText(version:RulesVersion=CURRENT_RULES,bishops?:BishopRules){
  if(officialRules(version))return '<div class="official-rules">'+rulesSummaryFor(bishops)+'<p><a href="/rules/">Open the rules page</a></p></div>'
  if(version>=4)return '<p>Checkmate wins. Bishops never capture or give check, and kings never roll.</p>'+
    '<dl><dt>1 · Devastated</dt><dd>Cannot move or capture. The piece disappears after three further turns unless healed or converted.</dd>'+
    '<dt>2–3 · Guilt-ridden</dt><dd>Can move but cannot capture.</dd><dt>4–5 · Unaffected</dt><dd>Moves and captures normally.</dd>'+
    '<dt>6 · Berserker</dt><dd>After a first-move capture, the same piece must move again if it can. Its third counted capture brings bloodlust. Bloodlust pieces move only to capture and can take friendly pieces.</dd></dl>'+
    '<p>Most pieces roll on their first capture. Knights get one free capture. Taking a devastated piece is a Mercy Kill and leaves the capturer’s reaction unchanged. Taking a bishop devastates the capturer unless it is a king or Berserker.</p>'+
    (delayedAbsolution(version)?'<p>A friendly bishop automatically absolves a guilt-ridden or devastated teammate on any of its eight neighboring squares after the opponent completes a turn with the bishop and teammate still adjacent. The piece keeps its original roll.</p>':
      automaticAbsolution(version)?'<p>A friendly bishop automatically absolves a guilt-ridden or devastated piece on any of its eight neighboring squares. The piece keeps its original roll.</p>':
      '<p>Select your bishop and choose <strong>Absolve</strong> on each adjacent guilt-ridden or devastated piece you want to heal. Then make a board move with any legal piece.</p>')+
    '<p>Enemy bishops cast shame on non-bishop, non-king, non-Berserk neighbors directly above, below, left, or right. After each completed turn of the affected piece’s owner it can become guilty, then devastated, then switch sides. A nearby friendly bishop blocks shame'+
    (automaticAbsolution(version)?'.':' and reverses one stage per turn.')+' A friendly king immediately rallies adjacent distressed pieces.</p>'+
    '<p>Converted pieces start over. Promotion preserves reaction and capture count, except promotion to bishop resets both.</p>'+
    '<p><a href="/rules/">Read the full rules</a> · <a href="'+officialRulesVideo+'" target="_blank" rel="noopener">Watch Bardelo’s official rules</a></p>'
  const bonus=version>=3
    ?'After capturing on the first move, the same piece must move again if it has a legal move. Otherwise, the turn ends automatically.'
    :'After capturing on the first move, move the same piece again or select End turn.'
  return (version===1?'<p>This match uses the original rules. Kings cannot be captured.</p>':'')+
    '<p>Every piece rolls once, on its first capture.</p><dl><dt>1 · Devastated</dt><dd>Frozen. A friendly bishop must absolve it within its owner’s next three turns.</dd><dt>2–3 · Guilt-ridden</dt><dd>Can move but cannot capture until absolved.</dd><dt>4–5 · Unaffected</dt><dd>Moves and captures normally.</dd><dt>6 · Berserker</dt><dd>'+bonus+
    ' On the Berserker’s third capture, bloodlust limits it to captures, including friendly pieces.</dd></dl><p>Select a friendly bishop in any of the eight squares around a guilt-ridden or devastated piece, including the corners. Tap a piece with a green circle and choose Absolve. Absolution uses one turn. An absolved piece never rolls again.'+
    (version===1?'':' A piece on its bonus move can capture the opposing king if it can legally reach it. That wins the game immediately. Otherwise, checkmate wins as usual.')+'</p>'
}
const defaults={volume:35,yells:true,diceSound:true,blood:'low',shake:false,flash:false,motion:matchMedia('(prefers-reduced-motion: reduce)').matches,crt:false,coords:true,hints:true,autoFlip:false,confirm:true,speed:'normal',theme:'parchment',diceMotion:true,drag:true,last:true,pieces:'classic',uiSound:true,ads:true,moodMotion:true}
let prefs={...defaults};try{prefs={...prefs,...JSON.parse(localStorage.getItem('remorse-settings')??'{}')}}catch{}
type Snapshot={room:{white?:string;black?:string;whiteAccount?:boolean;blackAccount?:boolean;open:boolean;rated:boolean;friendInvite?:boolean;bot?:Side;tournament?:string;tournamentStart?:number;control:Control;ratingPool?:string|null;countries?:Partial<Record<Side,string>>;nameplates?:Partial<Record<Side,number|null>>};seat:Side|null;match:Match;now:number;ratingImpact?:RatingImpact;chat?:GameChat}
type Session={name:string;account:boolean;signIn:boolean;passkeys:boolean;emailReady:boolean;emailLinked:boolean;passwordReady:boolean;admin:boolean;canSwitchAccounts:boolean;addingAccount:boolean}
type SavedAccounts={limit:number;canAdd:boolean;accounts:{id:string;name:string;current:boolean;removable:boolean}[]}
type SearchTicket=Control&{rated:boolean;flexible:boolean;searchId:string}
let session:Session|null=null
const accountChanges=typeof BroadcastChannel==='function'?new BroadcastChannel('remorse-account-session'):null
accountChanges?.addEventListener('message',()=>location.reload())
function reloadForAccount(path:string){
  accountChanges?.postMessage('changed')
  history.replaceState({},'',path)
  location.reload()
}
let mode='home', m:Match|null=null, selected:number|null=null, absolve=false, flipped=false, tab='Moves', status=''
let accountTab='', myProfile:ProfilePage|null=null, friendsVersion=0, lastFriends=''
let id='', info:Snapshot['room']|null=null, seat:Side|null=null, offset=0, socket:WebSocket|null=null, busy=false
let ratingImpact:RatingImpact|undefined
let practiceRating:number|null=null
let difficulty:Difficulty='tactical'
let quickName=''
let quickCountry=''
let quickBot=false
const botLevel=():Difficulty=>quickBot?'rookie':difficulty
let human:Side='white'
let botAgent:Worker|null=null
let coaching=false, coachSeen:CoachTopic[]=[], coachPaused=false, coachTimer=0
let resultTimer=0
let choice=3, flexible=true, queue:SearchTicket|null=null, queueTimer=0, generation=0, rated=false
let playTab:'live'|'daily'='live'
let bishopRules:BishopRules|undefined=bishopModes.find(value=>value===stored<string>('remorse-bishop-rules'))
let dailyChoice:number=3
let dailyLobby:DailyLobby|null=null, dailyBusy=false, dailyLoading=false, dailyMessage=''
let presence:WebSocket|null=null, presenceTimer=0
let names={white:'White',black:'Black'}
let past:Match[]=[], future:Match[]=[], review:number|null=null, seed=initial(), promotion:Action[]=[]
let audio:AudioContext|undefined, soundVersion=-1, focus=4
const sponsorRails=document.createElement('div')
sponsorRails.className='sponsor-rails'
const sponsorBottom=document.createElement('div')
sponsorBottom.className='sponsor-bottom'
const sponsorOrigin='https://remorse-chess-banners.lukastadros06.workers.dev'
document.body.appendChild(sponsorRails)
document.body.appendChild(sponsorBottom)
let mobileSponsorDismissed=false
try{mobileSponsorDismissed=sessionStorage.getItem('remorse-hide-mobile-banner')==='1'}catch{}
sponsorBottom.addEventListener('click',event=>{
  if(!(event.target instanceof Element)||!event.target.closest('[data-dismiss-sponsor]'))return
  mobileSponsorDismissed=true
  try{sessionStorage.setItem('remorse-hide-mobile-banner','1')}catch{}
  renderSponsor()
})
function sponsorFrame(format:string,title:string){
  const label=format==='mobile'
    ?'<div class="sponsor-caption"><span>Advertisement</span><button type="button" data-dismiss-sponsor aria-label="Hide ads for this visit">Hide ad</button></div>'
    :'<span>Advertisement</span>'
  return '<aside class="sponsor">'+label+'<iframe title="'+title+'" loading="lazy" sandbox="allow-scripts allow-popups allow-same-origin" referrerpolicy="origin" src="'+sponsorOrigin+'/banner/'+format+'"></iframe></aside>'
}
function renderSponsor(){
  if(location.hostname!=='remorsechess.com'||navigator.userAgent.includes('RemorseChess-iOS'))return
  const width=document.documentElement.clientWidth
  const inMatch=Boolean(m&&(mode==='online'||mode==='local'||mode==='bot'))
  const tallEnough=!matchMedia('(max-height: 540px)').matches
  const mobile=width<752||matchMedia('(pointer: coarse)').matches
  const rails=!mobile&&prefs.ads&&inMatch&&width>=1260&&tallEnough
  const homeRail=!mobile&&prefs.ads&&mode==='home'&&width>=1360&&tallEnough
  const railLayout=rails?'match':homeRail?'home':''
  let bottom=''
  if(prefs.ads&&mobile){
    const browsing=mode==='home'&&!queue||mode==='bot-picker'||mode==='account'&&accountTab==='tournaments'
    if(width>=320&&!mobileSponsorDismissed&&(browsing||inMatch&&m?.game.result))bottom='mobile'
  }else if(prefs.ads&&(mode==='home'||inMatch))bottom='desktop'
  document.body.classList.toggle('match-sponsors',rails)
  document.body.classList.toggle('home-sponsors',homeRail)
  if(sponsorRails.dataset.layout!==railLayout){
    sponsorRails.dataset.layout=railLayout
    sponsorRails.innerHTML=(rails?sponsorFrame('match-left','Left banner ad'):'')+
      (railLayout?sponsorFrame('match-right','Right banner ad'):'')
  }
  if(sponsorBottom.dataset.format!==bottom){
    sponsorBottom.dataset.format=bottom
    sponsorBottom.innerHTML=bottom?sponsorFrame(bottom,'Bottom banner ad'):''
  }
}
window.addEventListener('resize',renderSponsor)
async function api<T>(path:string,data?:unknown):Promise<T>{
  const r=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)})
  if(r.status===204)return undefined as T
  const x=await r.json().catch(()=>({error:'Server unavailable'}))
  if(!r.ok)throw Error((x as {error?:string}).error??'Request failed')
  return x as T
}
let sessionPromise:Promise<Session>|null=null
async function login(){
  if(session)return session
  sessionPromise??=api<Session>('session').finally(()=>{sessionPromise=null})
  const value=await sessionPromise
  if(value!==session)connectPresence()
  session=value
  if(value.account){
    const remote=await api<Partial<typeof defaults>>('settings').catch(()=>null)
    if(remote){
      for(const key of Object.keys(defaults) as (keyof typeof defaults)[]){
        if(key!=='ads'&&typeof remote[key]===typeof defaults[key])prefs={...prefs,[key]:remote[key]}
      }
      try{localStorage.setItem('remorse-settings',JSON.stringify(prefs))}catch{}
    }
  }
  return value
}
const button=(action:string,text:string,cls='',disabled=false)=>'<button class="'+cls+'" data-do="'+action+'"'+(disabled?' disabled':'')+'>'+text+'</button>'
const today=()=>Date.now()+(mode==='online'?offset:0)
const daysLabel=(days:number)=>days+(days===1?' day':' days')
const ratingNumber=new Intl.NumberFormat()
const clockLabel=(c:Control)=>c.days?daysLabel(c.days)+' / turn':c.seconds?(c.seconds%60===0?c.seconds/60:Math.floor(c.seconds/60)+':'+String(c.seconds%60).padStart(2,'0'))+'+'+c.increment:'∞'
function clocks(indices:number[],showPool=true){
  return indices.map(i=>'<button data-control="'+i+'" aria-pressed="'+(!flexible&&choice===i)+'" '+(queue?'disabled':'')+'><b>'+clockLabel(presets[i])+'</b>'+
    (showPool?'<small>'+(presets[i].seconds?pool(presets[i].seconds,presets[i].increment):'Untimed')+'</small>':'')+'</button>').join('')
}
const liveGroups=[['Bullet',[12,0,1,2],'bullet'],['Blitz',[3,4,5,6],'blitz'],['Rapid',[7,8,9,10],'clock']] as const
let presenceFailures=0
function connectPresence(){
  clearTimeout(presenceTimer)
  presence?.close()
  const ws=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/api/presence')
  presence=ws
  ws.onopen=()=>{if(presence===ws)presenceFailures=0}
  ws.onmessage=event=>{if(event.data==='{"friendInvite":true}')void refreshGameInvites()}
  ws.onclose=()=>{
    if(presence!==ws)return
    presence=null
    const delay=Math.min(60_000,(navigator.onLine?5000:15000)*2**Math.min(presenceFailures++,4))
    presenceTimer=window.setTimeout(connectPresence,delay+Math.random()*1000)
  }
}
let gameInvites:GameInvite[]=[]
function gameInviteMarkup(){
  if(!gameInvites.length)return ''
  return '<section class="lobby-invites"><h3>'+retroIcon('friends')+' Game invitations</h3><ul>'+
    gameInvites.map(invite=>'<li><span><b>@'+safe(invite.handle)+'</b><small>'+safe((invite.control.seconds?clockLabel(invite.control):'Untimed')+rulesTag(invite.control.bishops))+'</small></span>'+
      '<button type="button" data-join-invite="'+safe(invite.id)+'">Join game</button></li>').join('')+'</ul></section>'
}
async function refreshGameInvites(){
  if(!session?.account||document.hidden)return
  try{
    gameInvites=await api<GameInvite[]>('game-invites')
    const node=$('#lobby-invites')
    if(node&&!node.contains(document.activeElement))node.innerHTML=gameInviteMarkup()
  }catch{}
}
setInterval(()=>{if(mode==='home')void refreshGameInvites()},15_000)
function rulesToggle(){
  const current=bishopRules??'newest'
  return '<fieldset class="rules-toggle" '+(queue||dailyBusy?'disabled':'')+'><legend class="sr-only">Rules</legend><span class="rules-track">'+
    (['newest',...bishopModes] as const).map(value=>'<label title="'+bishopModeLabels[value]+'"><input type="radio" name="bishop-rules" value="'+value+'" aria-label="'+bishopModeLabels[value]+'" '+(value===current?'checked':'')+'><i aria-hidden="true"></i></label>').join('')+
    '</span><small aria-hidden="true">'+bishopModeLabels[current]+'</small></fieldset>'
}
const rulesTag=(bishops?:BishopRules)=>bishops?' · '+bishopModeLabels[bishops]:''
function livePanel(){
  return '<div class="queue-preference"><button data-do="quick-clock" aria-controls="clock-groups" aria-pressed="'+flexible+'" '+(queue?'disabled':'')+'>Any popular clock</button>'+
    (flexible&&!queue?'<small class="clock-toggle-hint">Tap again to choose a fixed clock.</small>':'')+'</div>'+
    '<div id="clock-groups" class="clock-groups'+(flexible?' flexible-clock':'')+'">'+liveGroups.map(([label,indices,icon])=>'<section><h3>'+retroIcon(icon)+label+'</h3><div class="clocks">'+clocks([...indices],false)+'</div></section>').join('')+'</div>'+
    button('more','Custom clock & untimed','link')+
    (!flexible&&(choice===11||choice>=13)?'<small>Selected: '+(presets[choice].seconds?clockLabel(presets[choice]):'Untimed')+'</small>':'')+
    (session?.account?'<label class="rated"><input id="rated" type="checkbox" '+(rated?'checked':'')+' '+(queue?'disabled':'')+'> Ranked</label>':session?.passkeys?button('sign-in','Sign in for ranked play','link ranked-link'):'')+
    button(queue?'cancel':'queue',queue?'Cancel search':rated?'Find ranked match':flexible?'Quick match':'Find match','primary full')+
    '<div class="alt launch-actions">'+button('friend','<span>'+retroIcon('friends')+'</span>Play a friend')+button('local','<span>'+retroIcon('openings')+'</span>Same computer')+button('bot','<span>'+retroIcon('bot')+'</span>Practice vs bot')+button('watch','<span>'+retroIcon('watch')+'</span>Watch games')+'</div><p role="status" id="status">'+safe(status)+'</p>'
}
function dailyList(){
  if(!session?.account)return ''
  const games=dailyLobby?.games??[]
  return (dailyLobby?.queued?'<div class="daily-queued"><span>Waiting for a match · '+daysLabel(dailyLobby.queued)+' / turn'+rulesTag(dailyLobby.queuedBishops)+'</span>'+button('daily-cancel','Cancel search','link')+'</div>':'')+
    '<h3>Your Daily games</h3>'+(games.length?'<ul class="daily-games">'+games.map(game=>'<li><a href="/?game='+game.id+'"><b>'+safe(game.opponent??'Friend invitation')+'</b><small>'+
      daysLabel(game.days)+' / turn · '+(game.waiting?'Waiting for a friend':game.turn?'Your turn':'Opponent’s turn')+rulesTag(game.bishops)+'</small></a></li>').join('')+'</ul>':
      '<p>'+(dailyLobby?'No active Daily games.':dailyMessage?'':'Loading…')+'</p>')
}
function dailyPanel(){
  return '<h3>Days per turn</h3><div class="clocks daily-clocks">'+dailyDays.map(days=>'<button data-days="'+days+'" aria-pressed="'+(dailyChoice===days)+'" '+(dailyBusy?'disabled':'')+'><b>'+daysLabel(days)+'</b></button>').join('')+'</div>'+
    '<p class="daily-help">Your clock resets after each complete turn. A bonus move shares the same deadline.</p>'+
    (session?.account?'<div class="alt">'+button('daily-find','Find a random opponent','primary',dailyBusy)+button('daily-invite','Invite a friend','',dailyBusy)+'</div>':button('sign-in','Sign in to play Daily','primary full'))+
    '<p id="daily-status" role="status">'+safe(dailyMessage)+'</p><div id="daily-list">'+dailyList()+'</div>'
}
const landingPosition=replayStudy('e2e4 e7e5 b1c3 b8c6 g1f3 d7d5',4)
function landingBoard(){
  const tiles=grid.map((sq,i)=>{
    const piece=at(landingPosition,sq)
    const accent=sq===28?' selected':sq===35?' landing-capture':''
    return '<span class="sq '+((file(sq)+rank(sq))%2?'light':'dark')+accent+'">'+
      (prefs.coords&&i%8===0?'<span class="rank">'+(rank(sq)+1)+'</span>':'')+
      (prefs.coords&&i>=56?'<span class="file">'+'abcdefgh'[file(sq)]+'</span>':'')+
      (piece?'<span class="piece '+piece.side+'">'+art(piece.kind,piece.side)+'</span>':'')+'</span>'
  }).join('')
  return '<section class="landing-position" aria-labelledby="landing-position-title"><div class="landing-position-head"><h2 id="landing-position-title">First capture</h2><span>White to move</span></div>'+
    '<div class="board '+prefs.theme+'" role="img" aria-label="The white pawn on e4 can capture the black pawn on d5.">'+tiles+'</div>'+
    '<p class="landing-position-note">'+retroIcon('dice')+'<span><b>e4 to d5</b> · This capture would trigger a roll for the Pawn’s Capture Reaction.</span></p></section>'
}
const outageNoticeKey='remorse-dismissed-outage-2026-12-04'
const outageNoticeExpires=Date.parse('2026-12-07T05:00:00Z')
let outageNoticeDismissed=false
function home(){
  const notice=!outageNoticeDismissed&&Date.now()<outageNoticeExpires&&!stored<boolean>(outageNoticeKey)
    ?'<aside class="outage-notice" aria-label="Service notice"><p>Higher traffic overloaded Remorse Chess last night. Sorry if you couldn’t access the site. We’re back online.</p>'+
      '<button type="button" data-do="dismiss-outage" aria-label="Dismiss service notice"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 5 10 10m0-10L5 15"/></svg></button></aside>'
    :''
  const hero='<section class="hero"><div class="hero-copy"><h1>Remorse <em>Chess</em></h1><p class="creator-credit">By <a href="https://www.tiktok.com/@bardelo_bardalini" target="_blank" rel="noopener">Bardelo Bardalini</a></p><p class="sub">'+tagline+'</p><p>'+introduction+'</p><p><a href="#play" data-do="start-match">Start a Match</a> below or take a moment to <a href="/rules/">Learn the Rules</a>.</p>'+
    '<div class="hero-actions">'+button('learn',retroIcon('bot')+' Learn With a Bot','link')+'</div></div>'+
    '<div class="hero-art" aria-hidden="true"><img src="/after-hours/horse.webp" width="668" height="712" alt="" fetchpriority="high"></div></section>'
  const play='<section class="panel launch" id="play"><h2><span>'+retroIcon('rook')+' Play</span></h2><div class="pad">'+
    '<div class="play-tabs" role="group" aria-label="Play mode"><button data-do="live-tab" aria-pressed="'+(playTab==='live')+'">'+retroIcon('blitz')+'Live</button><button data-do="daily-tab" aria-pressed="'+(playTab==='daily')+'">'+retroIcon('daily')+'Daily</button></div>'+rulesToggle()+
    (canResume()?button('resume-game',retroIcon('play')+' Resume game','resume-game full'):'')+
    '<div id="lobby-invites">'+gameInviteMarkup()+'</div>'+(playTab==='daily'?dailyPanel():livePanel())+'</div></section>'
  return '<main class="home"><div class="home-notices">'+notice+'<button type="button" class="art-disclaimer" data-do="art-disclaimer" aria-haspopup="dialog">Art Disclaimer</button></div>'+
    hero+play+landingBoard()+'</main>'
}
let reviewCache:{source:Match;index:number;view:Match}|null=null
function view(){
  if(review===null)return m!
  if(reviewCache?.source===m && reviewCache.index===review)return reviewCache.view
  let game=seed
  for(const entry of m!.log.slice(0,review)){
    if(entry.action)game=play(game,entry.action,()=>entry.event?.roll??4)?.game??game
    if(entry.result)game={...game,result:entry.result}
  }
  const entry=m!.log[review-1]
  const snapshot={...m!,game,start:0,clock:entry?.clock??makeMatch(m!.control).clock,log:m!.log.slice(0,review)}
  reviewCache={source:m!,index:review,view:snapshot}
  return snapshot
}
let waitingForRound=false
const ownsTurn=()=>Boolean(mode!=='bot-exhibition'&&m?.start&&!m.game.result&&review===null&&(mode==='online'?seat===m.game.side&&!waitingForRound:mode!=='bot'||m.game.side===human))
const canAct=()=>!busy&&ownsTurn()
let gameChat:GameChat|undefined, botChatRequested=false
function chatContent(){
  if(!m||m.game.result||!m.start||(mode!=='online'&&mode!=='bot')||(mode==='online'&&(!seat||info?.open)))return ''
  if(mode==='bot'||info?.bot)return botChatRequested?'<p>Chat request sent.</p>':button('chat-request','Request chat')
  if(!gameChat)return button('chat-request','Request chat')
  if(gameChat.state==='closed')return '<p>Chat is closed.</p>'
  if(gameChat.state==='pending')return gameChat.from===seat?
    '<p>Chat request sent.</p>'+button('chat-close','Cancel request'):
    '<p>Your opponent would like to chat.</p>'+button('chat-accept','Accept chat','primary')+button('chat-decline','Decline')
  return '<ol class="chat-messages" aria-label="Game chat messages" aria-live="polite">'+gameChat.messages.map(message=>
    '<li><strong>'+(message.side===seat?'You':'Opponent')+'</strong> '+safe(chatPhrases[message.phrase])+'</li>').join('')+'</ol>'+
    '<form id="game-chat-form"><div><label for="game-chat-phrase">Message</label><select id="game-chat-phrase" name="phrase" required><option value="">Choose a message</option>'+
    Object.entries(chatPhrases).map(([key,phrase])=>'<option value="'+key+'">'+safe(phrase)+'</option>').join('')+
    '</select></div><button class="primary">Send</button></form>'+button('chat-close','End chat')
}
function chatPanel(){
  const content=chatContent()
  return content?'<section id="game-chat" class="panel game-chat" aria-labelledby="game-chat-title"><h2 id="game-chat-title" tabindex="-1">Game chat</h2>'+
    '<div id="game-chat-content">'+content+'</div><p id="game-chat-status" role="status"></p></section>':''
}
function refreshChat(){
  const content=$('#game-chat-content')
  if(!content)return
  const old=document.querySelector('#game-chat-form select') as HTMLSelectElement|null
  const value=old?.value
  const focused=old===document.activeElement
  content.innerHTML=chatContent()
  const next=document.querySelector('#game-chat-form select') as HTMLSelectElement|null
  if(next&&value)next.value=value
  if(next&&focused)next.focus({preventScroll:true})
  const list=$('.chat-messages')
  if(list)list.scrollTop=list.scrollHeight
  $('#chat-jump')?.replaceChildren(chatJumpLabel())
}
const chatJumpLabel=()=>gameChat?.state==='pending'&&gameChat.from!==seat?'Chat request':'Game chat'
async function sendChat(action:string,phrase?:FormDataEntryValue|null){
  const room=id, match=m
  try{
    if(mode==='online')await api('room/'+room+'/chat',{action,phrase})
    if(id!==room||(mode==='bot'&&m!==match))return
    if((mode==='bot'||info?.bot)&&action==='request'){
      botChatRequested=true
      refreshChat()
    }else if(mode==='online')await sync()
    $('#game-chat-status')?.replaceChildren()
  }catch(e){
    if(id===room)$('#game-chat-status')?.replaceChildren((e as Error).message)
  }
}
function player(side:Side,v:Match){
  const scientist=mode==='bot-exhibition'?exhibition?.[side]:mode==='bot'&&side!==human?playingScientist:undefined
  const who=scientist?.name??(mode==='online'?(info?.[side]??'Open seat'):
    mode==='bot'&&side!==human?(quickBot?quickName:practicePuzzle===undefined?(playingScientist?.name??'Bot '+selectedBotElo):'Practice bot'):names[side])
  const rating=mode==='online'?info?.nameplates?.[side]:side===human?practiceRating:null
  const ratedName=mode==='online'?Boolean(info?.[side]):mode==='bot'&&!quickBot&&side===human
  const displayRating=ratedName?' <span '+(mode==='bot'?'data-practice-rating ':'')+'title="'+safe((info?.ratingPool??(mode==='bot'&&v.control.seconds?pool(v.control.seconds,v.control.increment):'This game'))+(rating==null?' · No established rating':' rating'))+'">('+(rating??'?')+')</span>':''
  const privateSeat=mode==='online'?info?.bot===side:mode==='bot'&&quickBot&&side!==human
  const isOpponent=mode==='online'?Boolean(seat&&side!==seat&&info?.[side]):privateSeat
  const opponentType=session?.admin&&isOpponent?(privateSeat?'Bot':'Human'):''
  const opponentBadge=opponentType?'<span class="opponent-type" title="Opponent type (admins only)">'+opponentType+'</span>':''
  const country=mode==='online'?info?.countries?.[side]:mode==='bot'&&side===human?quickCountry:''
  const handle=privateSeat?button('private-profile',safe(who)):safe(who)
  return '<div class="player '+(side===v.game.side&&!v.game.result?'turn':'')+'">'+(scientist?'<span class="scientist-match-avatar">'+scientistPortrait(scientist)+'</span>':'<span class="icon '+side+'" aria-hidden="true">♚</span>')+
    '<div class="player-identity"><b>'+flag(country??'')+handle+displayRating+'</b><div class="player-meta"><small class="player-side '+side+'">'+cap(side)+(seat===side?' · You':'')+(scientist?' · '+scientist.elo+' Elo':'')+'</small>'+opponentBadge+'</div></div></div>'
}
const matchClocks='<div class="match-clocks" role="group" aria-label="Game clocks">'+(['white','black'] as const).map(side=>
  '<div class="match-clock"><span>'+cap(side)+'</span><time id="clock-'+side+'">—</time></div>').join('')+'</div>'
function ratingPreview({win,draw,loss,placement,projected}:RatingImpact){
  const outcomes=[['Win',win],['Draw',draw],['Loss',loss]] as const
  return '<section class="rating-impact" aria-labelledby="rating-impact-title"><h2 id="rating-impact-title">'+'Rating change'+' <small>Estimate</small></h2><dl>'+
    outcomes.map(([label,delta],index)=>'<div><dt>'+label+'</dt><dd class="'+(delta>0?'gain':delta<0?'loss':'')+'">'+
      (projected?.[index]??(delta>0?'+'+delta:delta<0?'−'+Math.abs(delta):'0'))+'</dd></div>').join('')+'</dl></section>'
}
function game(){
  if(!m)return '<main class="panel waiting"><p id="status" role="status">'+safe(status||'Opening room…')+'</p>'+button('home','← Return to lobby','return-lobby')+'</main>'
  const v=view(),g=v.game,upper=flipped?'white':'black'
  const official=officialRules(g.rulesVersion)
  const events=v.log.flatMap(e=>e.event?[e.event]:[])
  const last=events.findLast(e=>g.rulesVersion<4||e.action.type!=='absolve')
  const latestCapture=events.findLast(event=>Boolean(event.capture))
  const resultMood=latestCapture?.captureState?.mood??latestCapture?.mood
  const face=latestCapture ? latestCapture.captureState?.originalRoll??latestCapture.roll??0 : 0
  const reused=Boolean(latestCapture&&!latestCapture.roll&&face)
  const captureEffect=latestCapture?.effects?.findLast(effect=>effect.kind==='mercy'||effect.kind==='bishop-capture'||
    effect.kind==='absolution'&&latestCapture.action.type==='move'&&effect.square===latestCapture.action.to)
  const moodLine=latestCapture?(captureEffect?ruleEffectText[captureEffect.kind]:resultMood?moodNames[resultMood]:'Capture recorded'):'Waiting for a roll'
  const dieLabel=face?dice[face-1]:'–'
  const captureLabel=latestCapture?(reused?(official?'Capture Reaction '+face:'Original roll '+face)+' · No reroll':face?'Rolled '+face:'No roll'):'Awaiting a capture'
  const tray='<div class="die-row" data-roll><span id="die" data-die aria-hidden="true">'+dieLabel+'</span><div><b data-roll-label>'+captureLabel+'</b><small data-mood-line>'+moodLine+'</small></div></div>'
  const compactRoll='<div class="mobile-roll" data-roll aria-hidden="true"><span data-die>'+dieLabel+'</span><span data-mood-line>'+(latestCapture?moodLine:'No captures')+'</span></div>'
  const p=selected===null?undefined:at(g,selected)
  const selectedReaction=p&&assignedReaction(p)
  const playable=ownsTurn()
  const movable=prefs.drag&&playable
    ?new Set(legal(g).flatMap(action=>action.type==='move'?[action.from]:[]))
    :null
  const actions=p?legal(g,p.square):[]
  const board=(flipped?grid.slice().reverse():grid).map((sq,i)=>{
    const man=at(g,sq),target=prefs.hints&&actions.some(a=>a.type===(absolve?'absolve':'move')&&a.to===sq)
    const healer=playable&&actions.some(a=>a.type==='absolve'&&a.to===sq)
    const hasReaction=man&&(man.roll||man.mood!=='normal')
    const assigned=man&&assignedReaction(man)
    const reactionLabel=assigned?'Assigned reaction: '+moodNames[assigned]:''
    const marker=assigned?'<span class="reaction-marker '+assigned+'" aria-hidden="true" title="'+reactionLabel+'"></span>':''
    const previous=prefs.last&&last?.action.type!=='end'&&[last?.action.from,last?.action.to].includes(sq)
    const classes=[(file(sq)+rank(sq))%2?'light':'dark',selected===sq?'selected':'',target&&!healer?(man?'target take':'target'):'',healer?'heal-target':'',previous?'last':'',man?.kind==='k'&&inCheck(g,man.side)?'check':''].join(' ')
    return '<button tabindex="'+(sq===focus?0:-1)+'" aria-label="'+name(sq)+' '+(man?man.side+' '+labels[man.kind]+(hasReaction?', '+moodNames[man.mood]:'')+(assigned?', '+reactionLabel:'')+(healer?', can heal':''):'empty')+'" class="sq '+classes+'" data-square="'+sq+'"'+(movable?.has(sq)?' data-piece-drag':'')+'>'+marker+(prefs.coords&&i%8===0?'<span class="rank">'+(rank(sq)+1)+'</span>':'')+(prefs.coords&&i>=56?'<span class="file">'+'abcdefgh'[file(sq)]+'</span>':'')+(man?'<span data-piece-id="'+man.id+'" class="piece '+man.side+' '+man.mood+'">'+art(man.kind,man.side)+(hasReaction?'<b class="badge '+man.mood+'">'+(man.rescue||{normal:'·',devastated:'!',guilty:'×',psychopath:'+',bloodlust:'▲'}[man.mood])+'</b>':'')+'</span>':'')+'</button>'
  }).join('')
  const canTakeKing=g.bonus!==null&&legal(g).some(action=>action.type==='move'&&at(g,action.to)?.kind==='k'&&at(g,action.to)?.side!==g.side)
  const mandatoryBonus=bonusIsRequired(g)
  const bonusPiece=g.bonus===null?undefined:g.pieces.find(p=>p.id===g.bonus)
  const prompt=playable?(mandatoryBonus&&bonusPiece?(official?'Capture again with the '+labels[bonusPiece.kind]+' on '+name(bonusPiece.square)+'.':'Move the '+labels[bonusPiece.kind].toLowerCase()+' on '+name(bonusPiece.square)+' again.'):
    official&&bonusPiece?'Move the '+labels[bonusPiece.kind]+' on '+name(bonusPiece.square)+' again, or select End turn to skip.':
    actions.some(a=>a.type==='absolve')?'Tap a green circle to absolve that piece.':''):''
  const headline=g.result?(g.result.reason===firstMoveCancellation?'Game cancelled · '+firstMoveCancellation:(g.result.winner?cap(g.result.winner)+' wins':'Draw')+' · '+g.result.reason):waitingForRound&&mode==='online'?'Round starts shortly':!v.start&&review===null?(info?.friendInvite&&seat?'Invitation sent · Waiting for your friend':'Waiting for an opponent'):bonusPiece?cap(g.side)+' · '+(canTakeKing?'King capture available':official?(mandatoryBonus?'Second capture required':'Optional extra move'):mandatoryBonus?'Bonus move required':'Bonus move'):cap(g.side)+' to move'
  const history=v.log.map(e=>{
    const x=e.event
    if(!x)return e.result?'<li>'+safe(e.result.reason)+'</li>':''
    const annotations=[x.roll?'🎲 '+x.roll+' · '+moodNames[x.mood!]:x.mood==='bloodlust'?'Became Bloodlusted':'',x.capture?.side===x.side?'Friendly capture':'',...(x.effects??[]).map(effect=>ruleEffectText[effect.kind]+' · '+name(effect.square)+(effect.mood?' · '+moodNames[effect.mood]:'')),...x.vanished.map(p=>cap(p.side)+' '+labels[p.kind].toLowerCase()+' on '+name(p.square)+' self-captured')].filter(Boolean)
    return tab==='Events'&&!annotations.length&&x.action.type!=='absolve'?'':'<li><span>'+x.turn+' '+(x.side==='white'?'○':'●')+'</span><div><b>'+safe(x.text)+'</b>'+annotations.map(a=>'<small>'+safe(a)+'</small>').join('')+'</div></li>'
  }).join('')
  const other=seat&&opposite(seat)
  const opponent=mode==='online'&&session?.account&&!info?.bot&&other&&info?.[other+'Account' as 'whiteAccount'|'blackAccount']?info[other]:null
  const preview=mode==='online'&&seat&&info?.rated&&review===null&&!g.result&&ratingImpact?ratingPreview(ratingImpact):''
  return '<main class="game">'+matchClocks+'<section class="game-board-area"><div class="crumb">'+(mode==='online'&&info?.control.days?button('daily-tab','← Daily'):mode==='bot'&&practicePuzzle!==undefined?'<a href="/puzzles/">← Puzzles</a>':mode==='bot'&&!quickBot?button('bot','← Opponents'):mode==='bot-exhibition'?button('admin','← Admin'):info?.tournament?'<a href="'+tournamentLink(info.tournament)+'">← Tournament</a>':button('home','← Return to lobby','return-lobby'))+'<b>'+safe(mode==='online'?(info?.control.days?('DAILY · '+clockLabel(info.control).toUpperCase()):info?.tournament?'TOURNAMENT · '+clockLabel(info.control):info?.rated?'RATED ONLINE':info?.bot?'RANKED QUEUE · UNRATED':'CASUAL ONLINE'):mode==='local'?'SAME COMPUTER':mode==='bot'?(quickBot?'QUICK PLAY':practicePuzzle===undefined?(coaching?'LEARN WITH A BOT':'BOT '+selectedBotElo):'PUZZLE PRACTICE'):'BOT VS BOT · EXHIBITION')+'</b>'+button('flip','⇅ Flip')+'</div>'+(g.bishops?'<p class="rules-mode">'+bishopModeLabels[g.bishops]+'</p>':'')+coachPanel(g)+player(upper,v)+'<div class="board '+prefs.theme+'" role="group" aria-label="Chessboard">'+board+'<div id="particles"></div></div>'+player(opposite(upper),v)+'<div class="action-bar"><strong aria-live="polite">'+safe(headline)+'</strong>'+compactRoll+(g.result?button('result','Result'):'')+(playable&&bonusPiece&&!mandatoryBonus?button('end','End turn','primary'):'')+(playable&&actions.some(a=>a.type==='absolve')?button('absolve',absolve?'Cancel':'✧ Absolve',absolve?'primary':''):'')+'</div>'+openingCountdown()+(mode==='online'&&info?.open?button(seat?'share':'join',seat?'Copy invite link':'Join game','primary'):'')+(m.offer&&!m.game.result&&(mode!=='online'||seat&&seat!==m.offer)?'<div>Draw offered '+button('accept','Accept')+button('decline','Decline')+'</div>':'')+'<p id="status" role="status">'+safe(status||prompt)+'</p>'+preview+(chatContent()?'<button id="chat-jump" class="chat-jump" data-do="game-chat" aria-controls="game-chat">'+chatJumpLabel()+'</button>':'')+'<button class="game-jump" data-do="game-details" aria-controls="match-details">Moves &amp; details</button></section><aside id="match-details"><button class="board-jump" data-do="game-board">Back to board</button>'+chatPanel()+'<section class="panel"><h2>◆ DICE TRAY</h2>'+tray+''+(p?'<div class="inspector"><b>'+cap(p.side)+' '+labels[p.kind]+' · '+name(p.square)+'</b><small>'+(p.roll?moodNames[p.mood]+' · Rolled '+p.roll:p.mood!=='normal'?moodNames[p.mood]:g.rulesVersion>=4&&(p.kind==='k'||p.kind==='b'&&!g.bishops)?'No die roll':'Hasn’t rolled')+' · '+p.kills+' captures</small>'+(selectedReaction?'<small>Assigned reaction: '+moodNames[selectedReaction]+'</small>':'')+'</div>':'')+g.pieces.filter(p=>p.rescue).map(p=>'<div class="rescue">'+cap(p.side)+' '+labels[p.kind]+' '+name(p.square)+' · '+(p.rescue===1?'Last chance':p.rescue+' turns left')+'</div>').join('')+'</section><section class="panel details"><div class="tabs">'+['Moves','Events','Rules'].map(t=>'<button data-tab="'+t+'" aria-pressed="'+(t===tab)+'">'+t+'</button>').join('')+'</div><div id="log" data-tab="'+tab+'">'+(tab==='Rules'?rulesText(g.rulesVersion,g.bishops):history?'<ol>'+history+'</ol>':'<p>No entries yet.</p>')+'</div>'+(m.log.length?'<div class="review">'+button('first','⏮')+button('prev','◀')+'<span>'+(review??'Latest')+'</span>'+button('next','▶')+button('live','⏭')+'</div>':'')+'</section><div class="tools">'+(mode==='local'?button('undo','Undo')+button('redo','Redo')+button('names','Player names'):'')+(mode!=='bot-exhibition'&&!g.result&&v.start&&!(mode==='online'&&waitingForRound)&&(mode!=='online'||seat)?(info?.bot&&mode==='online'?'':button('offer','Offer draw'))+button('resign','Resign'):'')+(mode==='online'?button('share','Share'):button('restart','Restart'))+(g.result&&mode==='online'&&seat&&!info?.tournament?(info?.control.days?button('daily-tab','Daily games'):info?.bot?button('queue-again','Find another ranked match'):button('rematch','Rematch')):'')+(session?.account&&mode==='online'&&seat&&!info?.open&&!info?.bot?button('conduct','Report or block'):'')+(opponent?button('opponent-profile','Player profile'):'')+(m.log.length?button('export','Export'):'')+'</div></aside></main>'
}
function siteNavigation(){
  const current=mode==='home'?(playTab==='daily'?'daily-tab':'home'):mode==='account'?accountTab:mode==='bot-picker'?'bot':''
  const item=(icon:Parameters<typeof navLink>[0],label:string,action?:string,href?:string)=>navLink(icon,label,href,action,current===action)
  const groups=sectionLinks.map((links,i)=>navGroup(i?'Learn':'Play',links.map(([icon,label,href,action])=>item(icon,label,action||undefined,href)).join(''))).join('')
  return '<nav id="site-nav" aria-label="Main navigation">'+groups+navGroup('Community and account',item('ratings','Ratings','leaders','/#leaders')+
    (session?.account?item('ratings','Rating history','stats','/#stats'):'')+item('friends','Friends','friends','/#friends')+
    (session?.account?item('profile','Profile','profile','/#profile'):session?.addingAccount?'':session?.passkeys?item('profile','Sign in','sign-in'):
      session?.signIn?item('profile','Sign in',undefined,'/api/auth/start'):'')+
    (session?.canSwitchAccounts?item('switch',session.addingAccount?'Add account':'Switch account','accounts'):'')+
    (session?.admin?item('profile','Admin','admin','/#admin'):'')+item('settings','Settings','settings'))+'</nav>'
}
function setSiteMenu(open:boolean){
  $('#site-menu')?.setAttribute('aria-expanded',String(open))
  $('#app')?.classList.toggle('site-menu-open',open)
}
const squareContent=new WeakMap<Element,string>()
let renderedNavigation=''
function updateGame(markup:string){
  const board=$('.game .board')
  const area=board?.parentElement
  const details=$('#match-details')
  if(!board||!area||!details)return false
  const template=document.createElement('template')
  template.innerHTML=markup
  const next=template.content.querySelector('.game .board')
  if(!next)return false
  const current=Array.from(board.querySelectorAll('[data-square]'))
  const bySquare=new Map(current.map(tile=>[tile.getAttribute('data-square'),tile]))
  const spritesById=new Map(Array.from(board.querySelectorAll('[data-piece-id]'),piece=>
    [piece.getAttribute('data-piece-id'),piece.querySelector('img')]))
  const ordered=Array.from(next.querySelectorAll('[data-square]')).map(tile=>{
    const existing=bySquare.get(tile.getAttribute('data-square'))!
    for(const attr of ['class','aria-label','tabindex','data-piece-drag']){
      const value=tile.getAttribute(attr)
      if(value===null)existing.removeAttribute(attr)
      else if(value!==existing.getAttribute(attr))existing.setAttribute(attr,value)
    }
    const content=tile.innerHTML
    if((squareContent.get(existing)??existing.innerHTML)!==content){
      const piece=tile.querySelector('[data-piece-id]')
      const image=piece?.querySelector('img')
      const sprite=piece&&spritesById.get(piece.getAttribute('data-piece-id'))
      if(sprite&&image&&sprite.getAttribute('src')===image.getAttribute('src'))image.replaceWith(sprite)
      existing.replaceChildren(...tile.childNodes)
    }
    squareContent.set(existing,content)
    return existing
  })
  if(ordered.some((tile,i)=>current[i]!==tile)){
    const particles=board.querySelector('#particles')
    for(const tile of ordered)board.insertBefore(tile,particles)
  }
  for(const theme of ['parchment','slate'])board.classList.toggle(theme,next.classList.contains(theme))
  const children=Array.from(area.children)
  const boardIndex=children.indexOf(board)
  const marks=children[boardIndex+1]?.classList.contains('rc-annotation-controls')?children[boardIndex+1]:null
  const nextChildren=Array.from(next.parentElement!.children)
  const boundary=nextChildren.indexOf(next)
  children.slice(0,boardIndex).forEach(el=>el.remove())
  children.slice(boardIndex+(marks?2:1)).forEach(el=>el.remove())
  for(const child of nextChildren.slice(0,boundary))area.insertBefore(child,board)
  for(const child of nextChildren.slice(boundary+1))area.appendChild(child)
  details.replaceWith(template.content.querySelector('#match-details')!)
  board.dispatchEvent(new Event('remorse-board-updated',{bubbles:true}))
  return true
}
function render(){
  if(drag&&(drag.game!==m?.game||drag.flipped!==flipped||!prefs.drag||!canAct()))finishDrag()
  const accountView=$('#account')
  const focused=document.activeElement instanceof HTMLElement&&document.activeElement.matches('[data-square]')
  const settingsDialog=$<HTMLDialogElement>('#modal')
  const settingsOpen=settingsDialog?.open&&settingsDialog.dataset.kind==='settings'
  const settingsScroll=settingsOpen?settingsDialog.scrollTop:0
  const setting=settingsOpen?document.activeElement?.getAttribute('data-pref'):null
  const oldChatSelect=document.querySelector('#game-chat-form select') as HTMLSelectElement|null
  const oldChatValue=oldChatSelect?.value
  const chatFocused=oldChatSelect===document.activeElement
  const oldLog=$('#log')
  const logScroll=oldLog?.dataset.tab===tab&&oldLog.clientHeight?
    {top:oldLog.scrollTop,atEnd:oldLog.scrollHeight-oldLog.scrollTop-oldLog.clientHeight<24}:null
  const playing=mode!=='home'&&mode!=='account'&&mode!=='bot-picker'
  const navigation=siteNavigation()
  const content=mode==='home'?home():mode==='bot-picker'?botPicker():mode==='account'?'<main class="panel account'+(['friends','profile','admin'].includes(accountTab)?' social-account':'')+
    '" id="account" data-page="'+safe(accountTab)+'">Loading…</main>':game()
  if(!playing||!updateGame(content)){
    finishDrag()
    root.innerHTML=siteHeader(true)+navigation+content+
      '<footer>REMORSE CHESS '+button('about','About')+' <a href="/privacy/">Privacy</a> <a href="/support/">Support</a> <a href="/source/">Source code</a></footer><dialog id="modal"></dialog>'
  }else{
    if(settingsDialog?.open&&!settingsOpen)settingsDialog.close()
    if(navigation!==renderedNavigation){
      const nav=$('#site-nav')!
      nav.insertAdjacentHTML('beforebegin',navigation)
      nav.remove()
    }
  }
  renderedNavigation=navigation
  setSiteMenu(false)
  renderSponsor()
  if(mode==='account'&&accountView?.dataset.page===accountTab)$('#account')?.replaceWith(accountView)
  document.body.classList.toggle('crt',prefs.crt)
  document.body.classList.toggle('reduced',prefs.motion||prefs.speed==='off')
  document.body.classList.toggle('match-open',mode!=='home'&&mode!=='account'&&mode!=='bot-picker')
  if(focused){
    const tile=$('[data-square="'+focus+'"]')
    if(tile!==document.activeElement)tile?.focus({preventScroll:true})
  }
  const chatSelect=document.querySelector('#game-chat-form select') as HTMLSelectElement|null
  if(chatSelect&&oldChatValue)chatSelect.value=oldChatValue
  if(chatSelect&&chatFocused)chatSelect.focus({preventScroll:true})
  const chatLog=$('.chat-messages')
  if(chatLog)chatLog.scrollTop=chatLog.scrollHeight
  if(settingsOpen){
    settings()
    if(setting)$('[data-pref="'+setting+'"]')?.focus({preventScroll:true})
    $('#modal')!.scrollTop=settingsScroll
  }
  const log=$('#log')
  if(log&&tab!=='Rules')log.scrollTop=logScroll&&!logScroll.atEnd?logScroll.top:log.scrollHeight
  tick()
  if(mode==='home'&&playTab==='daily'&&!dailyLobby)void refreshDaily()
}
function tell(s:string){status=s;const el=$('#status');if(el)el.textContent=s}
function openingCountdown(){
  if(mode!=='online'||review!==null||waitingForRound||!m?.firstMoveDeadline||m.game.result)return ''
  return '<div class="first-move-clock"><span>'+(seat==='white'?'Make your first move':'Waiting for White’s first move')+
    '</span><span id="first-move-countdown" role="timer" aria-label="First move countdown"></span>'+
    '<small id="first-move-warning" role="status"></small></div>'
}
function tick(){
  if(!m)return
  if(waitingForRound&&info?.tournamentStart&&Date.now()+offset>=info.tournamentStart){
    waitingForRound=false
    if(mode==='online'&&!parked){render();return}
  }
  if(activeKind()!=='online'&&review===null){
    const next=expire(m,Date.now())
    if(next!==m){m=next;rememberBot();if(!parked){render();scheduleResult(next)};return}
  }
  if(parked||mode==='home'||mode==='account'||mode==='bot-picker')return
  const opening=$('#first-move-countdown')
  if(opening&&m.firstMoveDeadline){
    const seconds=Math.max(0,Math.ceil((m.firstMoveDeadline-today())/1000))
    const text=seconds+'s'
    if(opening.textContent!==text)opening.textContent=text
    const warning=$('#first-move-warning')
    if(warning&&seconds<=10&&!warning.textContent){
      warning.textContent=info?.tournament?'White’s clock starts when this countdown ends.':'The game will cancel if White doesn’t move.'
    }
  }
  const v=view()
  for(const side of ['white','black'] as const){
    const node=$('#clock-'+side)
    if(!node)continue
    const s=Math.ceil(remaining(v,side,today())/1000)
    const minutes=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
    node.textContent=v.control.days&&s>=86400?Math.floor(s/86400)+'d '+Math.floor(s%86400/3600)+'h':
      v.control.days&&s>=3600?Math.floor(s/3600)+'h '+Math.floor(s%3600/60)+'m':v.control.seconds?minutes:'∞'
    node.classList.toggle('low',Boolean(v.control.seconds&&s<15))
    node.parentElement?.classList.toggle('turn',!v.game.result&&v.game.side===side)
  }
}
setInterval(tick,250)
function modal(html:string,kind=''){
  const d=$<HTMLDialogElement>('#modal')!
  d.dataset.kind=kind
  d.removeAttribute('aria-labelledby')
  d.innerHTML='<form method="dialog" class="close"><button aria-label="Close">×</button></form>'+html
  if(!d.open)d.showModal()
}
function artDisclaimer(){
  modal('<h2 id="art-disclaimer-title">Art Disclaimer</h2><p>Please note that Remorse Chess currently uses art generated by LLM\'s, we are hoping to eventually commission real artists and pay them for their work. If you or someone you know would be interested in this work please reach out to <a href="mailto:uppercanadadigital2026@gmail.com">uppercanadadigital2026@gmail.com</a></p>','art-disclaimer')
  $('#modal')?.setAttribute('aria-labelledby','art-disclaimer-title')
}
function confirmAccountDeletion(){
  modal('<h2 id="deletion-title">Delete account</h2><p>This permanently removes your account, profile, ratings, and sign-in methods. '+
    'Your opponents keep their game records. Shared replays display “Deleted player” in place of your name.</p>'+
    '<p>For security, sign in within 15 minutes before making this request.</p>'+
    '<form id="delete-account" class="profile-edit"><label>Type DELETE to confirm<input name="confirm" maxlength="6" pattern="DELETE" '+
    'autocomplete="off" autocapitalize="characters" spellcheck="false" required></label>'+
    '<button class="danger-action">Permanently delete account</button><p id="delete-account-status" role="status"></p></form>','account-deletion')
  $('#modal')?.setAttribute('aria-labelledby','deletion-title')
}
async function deleteAccount(form:HTMLFormElement){
  const submit=form.querySelector('button')!
  const message=form.querySelector('#delete-account-status')!
  const confirm=String(new FormData(form).get('confirm')??'')
  submit.disabled=true
  message.textContent='Requesting deletion…'
  try{
    const result=await api<{receipt:string}>('auth/delete-account',{confirm})
    remember(savedRoom,null)
    history.replaceState({},'','/#account-deletion='+result.receipt)
    location.reload()
  }catch(error){
    message.textContent=error instanceof Error?error.message:'Unable to request account deletion.'
    submit.disabled=false
  }
}
async function accountDeletionReceipt(receipt:string){
  render()
  modal('<h2 id="deletion-title">Account deletion</h2><p id="delete-account-status" role="status">Checking your request…</p>'+
    '<p>Bookmark this page to check the status for up to 30 days.</p>'+button('check-deletion','Check status'),'deletion-receipt')
  $('#modal')?.setAttribute('aria-labelledby','deletion-title')
  const message=$('#delete-account-status')!
  try{
    const result=await api<{done:boolean}>('account-deletion/'+receipt)
    message.textContent=result.done?'Your account deletion is complete.':'Your account is signed out and deletion is in progress.'
  }catch(error){
    message.textContent=error instanceof Error?error.message:'Unable to check the deletion request.'
  }
}
function showResult(celebrate=false){
  if(!m?.game.result||mode==='home'||mode==='account')return
  const {winner,reason}=m.game.result
  const perspective=mode==='bot'?human:mode==='online'?seat:null
  const outcome=!winner?'draw':perspective&&winner!==perspective?'loss':'win'
  const cancelled=reason==='Game cancelled'||reason===firstMoveCancellation
  const title=cancelled?'Game cancelled':!winner?'Draw':mode==='bot-exhibition'&&exhibition?safe(exhibition[winner].label)+' wins':perspective?winner===perspective?'You win':'You lose':cap(winner)+' wins'
  const score=cancelled?'—':!winner?'½ – ½':winner==='white'?'1 – 0':'0 – 1'
  const winnerText=winner&&perspective?'<span class="result-winner">'+cap(winner)+' wins</span>':''
  const again=mode==='online'?(seat&&!info?.tournament?info?.control.days?button('daily-tab','Daily games','primary'):info?.bot?button('queue-again','Find another ranked match','primary'):button('rematch','Rematch','primary'):''):button('restart','Play again','primary')
  const victory=outcome==='win'&&celebrate&&!prefs.motion&&prefs.speed!=='off'
  modal('<section class="result-content '+outcome+(victory?' victory-celebrate '+(prefs.speed==='fast'?'victory-fast':''):'')+'" aria-labelledby="result-title">'+
    '<div class="result-emblem" aria-hidden="true"><span class="result-symbol">'+(outcome==='win'?'♛':outcome==='loss'?'♚':'½')+'</span></div>'+
    '<h2 id="result-title">'+title+'</h2><p class="result-reason">'+safe(reason)+(info?.bot&&!info.rated&&mode==='online'?' · Unrated game':'')+'</p>'+
    '<p class="result-score" aria-label="White–Black score">'+score+winnerText+'</p>'+
    (mode==='online'&&info?.rated&&seat&&!cancelled?'<p data-settled-rating role="status">Saving rating…</p>':'')+
    '<div class="result-actions">'+again+(m.log.length?button('review-result','Review game'):'')+
    (mode==='online'&&info?.tournament?'<a href="'+tournamentLink(info.tournament)+'">Back to tournament</a>':button('home','Return to lobby','return-lobby'))+'</div></section>','result')
  $('#modal')?.setAttribute('aria-labelledby','result-title')
  if(victory) addVictoryBurst()
  const line=$('[data-settled-rating]')
  if(line&&id)void showSettledRating(id,line)
}
async function showSettledRating(game:string,line:Element){
  for(let attempt=0;attempt<8&&line.isConnected;attempt++){
    try{
      const event=await api<RatingEvent|null>('rating-result?game='+game)
      if(event){
        const delta=ratingDelta(event.before,event.after)
        const value=Math.round(event.after.rating)
        line.textContent=event.pool+' rating '+value+' ('+(delta>0?'+':'')+delta+')'
        line.insertAdjacentHTML('afterend',button('stats','Rating history'))
        return
      }
    }catch{break}
    await new Promise(resolve=>window.setTimeout(resolve,350*(attempt+1)))
  }
  if(line.isConnected)line.textContent='Open Rating history to see the settled result.'
}
function addVictoryBurst(){
  const emblem=$('.result-emblem')
  if(!emblem)return
  const burst=document.createElement('span')
  burst.className='victory-burst'
  for(let i=0;i<18;i++){
    const spark=document.createElement('i')
    const angle=(i/18)*Math.PI*2
    const distance=63+(i%3)*13
    spark.style.setProperty('--x',Math.round(Math.cos(angle)*distance)+'px')
    spark.style.setProperty('--y',Math.round(Math.sin(angle)*distance)+'px')
    spark.style.setProperty('--spin',(i%2?1:-1)*(90+i*15)+'deg')
    spark.style.setProperty('--spark',['#ffe6a2','#f4b970','#f5d06e','#ff826f'][i%4])
    burst.appendChild(spark)
  }
  emblem.appendChild(burst)
}
function scheduleResult(match:Match,delay=0,celebrate=true){
  if(!match.game.result||review!==null)return
  clearTimeout(resultTimer)
  resultTimer=window.setTimeout(()=>{
    if(m===match&&review===null)showResult(celebrate)
  },delay)
}
let leaderboardHidden:boolean|undefined,leaderboardVisibilityBusy=false,leaderboardVisibilityMessage=''
function settings(){
  const checks=(fields:Record<string,string>)=>Object.entries(fields)
    .map(([key,label])=>'<label><input type="checkbox" data-pref="'+key+'" '+(prefs[key as keyof typeof prefs]?'checked':'')+'>'+label+'</label>').join('')
  const select=(key:'blood'|'speed'|'theme'|'pieces',label:string,opts:string[])=>
    '<label class="select-field">'+label+'<select data-pref="'+key+'">'+opts.map(v=>'<option value="'+v+'" '+(v===prefs[key]?'selected':'')+'>'+v[0].toUpperCase()+v.slice(1)+'</option>').join('')+'</select></label>'
  const group=(icon:Parameters<typeof retroIcon>[0],title:string,fields:string)=>
    '<fieldset class="settings-section"><legend>'+featureIcon(icon)+title+'</legend><div class="settings">'+fields+'</div></fieldset>'
  modal('<h2>Settings</h2><div class="settings-layout">'+
    group('openings','Board',select('theme','Board theme',['parchment','slate'])+select('pieces','Piece set',['pixel','classic'])+
      checks({last:'Last move highlight',drag:'Drag pieces',coords:'Coordinates',hints:'Move hints',autoFlip:'Auto-flip local board',confirm:'Confirm friendly captures'}))+
    group('dice','Motion &amp; effects',select('speed','Animation speed',['off','fast','normal'])+select('blood','Capture particles',['off','low','full'])+
      checks({diceMotion:'Dice animation',moodMotion:'Piece mood animation',shake:'Screen shake',flash:'Impact flash',motion:'Reduced motion',crt:'Scanlines'}))+
    group('settings','Audio','<label class="volume-field">Volume<input data-pref="volume" type="range" min="0" max="100" value="'+prefs.volume+'"></label>'+button('quiet','Quiet mode')+
      checks({yells:'Capture yells',diceSound:'Dice sounds',uiSound:'Move sounds'}))+
    group('watch','Site',checks({ads:'Sponsor banners'}))+
    (session?.admin?group('settings','Admin',
      '<label><input id="leaderboard-visibility" type="checkbox" '+(leaderboardHidden?'checked':'')+
      (leaderboardVisibilityBusy||leaderboardHidden===undefined?' disabled':'')+'>Hide my account from leaderboards</label>'+
      '<small id="leaderboard-visibility-status" role="status">'+safe(leaderboardVisibilityMessage)+'</small>'):'')+'</div>','settings')
}
async function updateLeaderboardVisibility(hidden?:boolean){
  if(!session?.admin||leaderboardVisibilityBusy)return
  const previous=leaderboardHidden
  leaderboardVisibilityBusy=true
  if(hidden!==undefined)leaderboardHidden=hidden
  const syncControl=()=>{
    const input=$<HTMLInputElement>('#leaderboard-visibility')
    if(input){
      input.disabled=leaderboardVisibilityBusy||leaderboardHidden===undefined
      input.checked=Boolean(leaderboardHidden)
    }
    $('#leaderboard-visibility-status')?.replaceChildren(leaderboardVisibilityMessage)
  }
  leaderboardVisibilityMessage=hidden===undefined?'Loading…':'Saving…'
  syncControl()
  try{
    const result=await api<{hidden:boolean}>('admin/leaderboard-visibility',hidden===undefined?undefined:{hidden})
    leaderboardHidden=result.hidden
    leaderboardVisibilityMessage=hidden===undefined?'':result.hidden?'Your account is hidden.':'Your account can appear in rankings.'
    const board=$('#account')
    if(hidden!==undefined&&board&&accountTab==='leaders'){
      void showLeaderboard(board,true,Boolean(board.querySelector('[data-do="leaders-friends"][aria-pressed=true]')))
    }
  }catch(e){
    leaderboardHidden=previous
    leaderboardVisibilityMessage=(e as Error).message
  }finally{
    leaderboardVisibilityBusy=false
    syncControl()
  }
}
let prefsTimer=0
function savePrefs(){
  try{localStorage.setItem('remorse-settings',JSON.stringify(prefs))}catch{}
  if(session?.account){
    clearTimeout(prefsTimer)
    prefsTimer=window.setTimeout(()=>void api('settings',prefs).catch(()=>{}),400)
  }
}
function clocksDialog(){
  modal('<h2>Custom clock &amp; untimed</h2><div class="clocks">'+clocks([11,...presets.map((_,i)=>i).slice(13)])+'</div><form id="custom"><h3>Custom clock</h3><div class="settings"><label>Minutes<input type="number" name="minutes" value="5" min="0" max="360" required></label><label>Seconds<input type="number" name="seconds" value="0" min="0" max="59" required></label><label>Increment<input type="number" name="increment" value="2" min="0" max="180" required></label></div><button class="primary">Use custom clock</button></form>')
}
type ResumableBot={match:Match;seed:Game;human:Side;quick:boolean;name:string;difficulty:Difficulty;elo:number;puzzleId?:number;scientistId?:string;coachSeen?:CoachTopic[];seenAt:number;leftAt?:number}
let parked:''|'online'|'bot'|'local'=''
const activeKind=()=>parked||mode
const savedRoom='remorse-live-room'
const savedBot='remorse-live-bot'
const hasPlayed=(match?:Match|null)=>Boolean(match?.log.some(entry=>entry.event))
function stored<T>(key:string):T|null{
  try{return JSON.parse(localStorage.getItem(key)??'null') as T|null}catch{return null}
}
function remember(key:string,value:unknown){
  try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(value))}catch{}
}
const defeatedKey=()=> 'remorse-defeated-bots/'+(session?.account?session.name.toLowerCase():'guest')
const defeatedBots=()=>stored<string[]>(defeatedKey())??[]
function rememberBot(leaving=false){
  if(activeKind()!=='bot'||!m)return
  if(playingScientist&&m.game.result?.winner===human){
    const beaten=defeatedBots()
    if(!beaten.includes(playingScientist.id))remember(defeatedKey(),[...beaten,playingScientist.id])
  }
  if(!hasPlayed(m)){remember(savedBot,null);return}
  const data:ResumableBot={match:m,seed,human,quick:quickBot,name:quickName,difficulty,elo:selectedBotElo,puzzleId:practicePuzzle,scientistId:playingScientist?.id,coachSeen:coaching?coachSeen:undefined,seenAt:Date.now(),leftAt:leaving?Date.now():undefined}
  remember(savedBot,data)
}
function canResume(){
  const bot=stored<ResumableBot>(savedBot)?.match
  return Boolean(parked&&m&&!m.game.result||stored<string>(savedRoom)||bot&&!bot.game.result&&hasPlayed(bot))
}
function parkGame(){
  if(!parked&&m&&!m.game.result&&((mode==='online'&&seat&&!info?.control.days)||hasPlayed(m)&&(mode==='bot'||mode==='local'))){
    parked=mode
    review=null;selected=null;clearTimeout(resultTimer)
  }else if(!parked){
    if(mode==='bot')remember(savedBot,null)
    if(mode==='online'&&m?.game.result&&stored<string>(savedRoom)===id)remember(savedRoom,null)
    closeRoom();m=null
  }
}
async function resumeGame(){
  if(queue)await cancel()
  if(parked&&m&&!m.game.result){
    mode=parked;parked='';status='';review=null
    if(mode==='online')history.replaceState({},'','/?game='+id)
    render();tick();scheduleResult(m,0,false);window.scrollTo(0,0)
    if(mode==='online')void sync()
    return
  }
  const room=stored<string>(savedRoom)
  if(room&&/^[a-f0-9]{32}$/.test(room)){
    await login()
    const result=await api<{resumable:boolean}>('room/'+room+'/resume-status')
    if(result.resumable){await online(room);return}
    if(stored<string>(savedRoom)===room)remember(savedRoom,null)
    render()
  }
  const data=stored<ResumableBot>(savedBot)
  if(!data||data.match.game.result||!hasPlayed(data.match))return
  closeRoom();mode='bot';id='';info=null;seat=null;status='';selected=null;review=null;absolve=false;past=[];future=[];tab='Moves'
  m=data.match;seed=data.seed;human=data.human;quickBot=data.quick;quickName=data.name;difficulty=data.difficulty;selectedBotElo=data.elo;practicePuzzle=data.puzzleId
  coaching=Boolean(data.coachSeen);coachSeen=data.coachSeen??[]
  playingScientist=scientistBots.find(bot=>bot.id===(data.scientistId==='rutherford'?'newton':data.scientistId))
  flipped=human==='black';soundVersion=m.version
  const now=Date.now()
  const disconnect=(data.leftAt??data.seenAt)+60_000
  if(!m.game.result&&m.game.side!==human){
    const {chooseMove}=await import('./bot.ts')
    for(let moves=0;moves<2&&!m.game.result&&m.game.side!==human;moves++){
      const due=Math.max(data.seenAt,m.start+(quickBot?thinkTime(m,remaining(m,m.game.side,m.start),()=>.5):230))
      if(due>Math.min(disconnect,now))break
      const step=chooseMove(m.game,botLevel())
      if(!step)break
      m=command(m,m.game.side,step,due)??m
    }
  }
  m=expire(m,Math.min(now,disconnect))
  if(!m.game.result&&now>=disconnect)m=end(m,{winner:opposite(human),reason:'Disconnected'},disconnect)
  history.replaceState({},'','/')
  rememberBot();render();scheduleResult(m,0,false);window.scrollTo(0,0);bot()
}
window.addEventListener('pagehide',()=>{
  if(queue){
    const ticket=queue
    queue=null;generation++;clearTimeout(queueTimer)
    navigator.sendBeacon('/api/queue',new Blob([JSON.stringify({...ticket,cancel:true})],{type:'application/json'}))
  }
  rememberBot(true)
})
window.addEventListener('pageshow',event=>{
  if(!event.persisted)return
  if(activeKind()==='bot'){tick();rememberBot()}
  if(mode==='home'&&!queue){status='';render()}
})
setInterval(()=>{if(activeKind()==='bot'&&m&&!m.game.result)rememberBot()},5000)
function closeRoom(){
  roomConnection++
  clearTimeout(roomReconnect)
  clearTimeout(roomHeartbeat)
  roomSocketReady=false
  roomFailures=0
  roomSync=null
  lastSync=0
  parked=''
  id=''
  gameChat=undefined;botChatRequested=false;waitingForRound=false
  clearTimeout(resultTimer)
  botAgent?.terminate();botAgent=null;clearTimeout(coachTimer);coachPaused=false;coaching=false
  if(socket){socket.onclose=null;socket.close();socket=null}
}
function goHome(){
  parkGame();void cancel();mode='home';playTab='live';status='';review=null
  history.replaceState({},'','/');render()
  window.scrollTo(0,0)
}
let practicePuzzle:number|undefined
function local(kind:string,control=presets[choice],fromQuickPlay=false,puzzleId?:number,scientist?:ScientistBot,learn=false){
  playingScientist=scientist
  practicePuzzle=puzzleId
  closeRoom();void cancel();history.replaceState({},'','/')
  if(puzzleId!==undefined)practiceRating=null
  quickBot=fromQuickPlay
  coaching=learn;coachSeen=[]
  if(learn){human='white';selectedBotElo=300}
  if(kind==='bot'){
    quickName=queueHandle()
    quickCountry=''
    const name=quickName
    if(session?.account)void api<ProfilePage>('profile').then(p=>{if(mode==='bot'&&quickName===name){quickCountry=p.details.country;render()}}).catch(()=>{})
  }
  mode=kind;m=makeMatch(control,Date.now())
  if(puzzleId!==undefined){
    m.game=puzzleAt(puzzleId).game
    human=m.game.side
    difficulty='tactical'
    history.replaceState({},'','/?practice-puzzle='+puzzleId)
  }
  seat=null;selected=null;absolve=false;review=null;flipped=kind==='bot'&&human==='black';past=[];future=[];tab='Moves';status='';soundVersion=-1;focus=4
  seed=m.game
  rememberBot()
  render()
  window.scrollTo(0,0)
  if(learn)showLessons(['welcome'])
  if(kind==='bot'||kind==='bot-exhibition')bot()
}
function coachPanel(game:Game){
  return coaching&&mode==='bot'&&review===null?'<aside class="coach" aria-label="Practice coach"><b>'+retroIcon('bot')+' Coach</b><p aria-live="polite">'+safe(coachPointer(game,human,selected))+'</p></aside>':''
}
// The bot waits until the player closes the lesson.
function showLessons(topics:CoachTopic[],delay=0){
  const fresh=topics.filter(topic=>!coachSeen.includes(topic))
  if(!fresh.length)return
  const match=m
  clearTimeout(coachTimer)
  coachPaused=true
  coachTimer=window.setTimeout(()=>{
    if(!coaching||m!==match||mode!=='bot'||review!==null||m?.game.result||$<HTMLDialogElement>('#modal')?.open){
      coachPaused=false
      bot()
      return
    }
    coachSeen=[...coachSeen,...fresh]
    rememberBot()
    modal(fresh.map(topic=>'<section><h2>'+coachLessons[topic].title+'</h2><p>'+coachText(topic,match!.game)+'</p></section>').join('')+
      '<form method="dialog"><button class="primary">Got it</button></form>','coach')
  },delay)
}
document.addEventListener('close',event=>{
  if(!coachPaused||(event.target as HTMLElement).id!=='modal')return
  coachPaused=false
  bot()
},true)
let roomConnection=0,roomReconnect=0,roomHeartbeat=0,roomFailures=0,lastSync=0
let roomSocketReady=false
let roomSync:{again:boolean;done:Promise<void>}|null=null
function sync(afterUpdate=false){
  if(!id)return
  if(roomSync){
    roomSync.again||=afterUpdate
    return roomSync.done
  }
  const room=id
  const request={again:false,done:Promise.resolve()}
  roomSync=request
  request.done=(async()=>{
    try{
      do{
        request.again=false
        lastSync=Date.now()
        const data=await api<Snapshot>('room/'+room)
        if(roomSync!==request)return
        apply(data)
      }while(request.again)
    }catch(e){
      if(roomSync===request){
        // Keep retrying through the HTTP fallback until the socket reconnects.
        if(roomSocketReady)socket?.close()
        if(!parked)tell((e as Error).message)
      }
    }finally{
      if(roomSync===request)roomSync=null
    }
  })()
  return request.done
}
function apply(data:Snapshot){
  if(m&&data.match.version<m.version)return
  const first=!m
  const hadResult=Boolean(m?.game.result)
  const previousLog=m?.log.length??0
  const waiting=Boolean(!data.match.game.result&&data.room.tournamentStart&&data.now<data.room.tournamentStart)
  const changed=first||m?.version!==data.match.version||seat!==data.seat||waitingForRound!==waiting
  const nextChat=data.match.game.result?undefined:
    (data.chat?.version??0)>=(gameChat?.version??0)?data.chat:gameChat
  const chatChanged=gameChat?.version!==nextChat?.version
  waitingForRound=waiting
  gameChat=nextChat
  if(changed)m=data.match
  offset=data.now-Date.now();info=data.room;seat=data.seat;ratingImpact=data.ratingImpact
  if(first){flipped=seat==='black';soundVersion=data.match.version;seed=initial(data.match.game.rulesVersion,data.match.game.bishops)}
  if(seat&&!data.room.control.days){
    if(!data.match.game.result)remember(savedRoom,id)
    else if(stored<string>(savedRoom)===id){
      remember(savedRoom,null)
      $('[data-do="resume-game"]')?.remove()
    }
  }
  if(changed&&!parked){
    const newEvent=!first&&review===null&&data.match.log.length>previousLog
    const healed=newEvent&&data.match.game.rulesVersion>=4&&data.match.log.at(-1)?.action?.type==='absolve'
    status=healed&&seat===data.match.game.side?passivePrompt:''
    render()
    const delay=newEvent?effects(data.match):0
    if(!hadResult&&(!data.room.tournament||seat))scheduleResult(data.match,delay,!first)
  }else if(chatChanged&&!parked)refreshChat()
}
function wire(room:string){
  if(id!==room||socket)return
  const ws=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/api/room/'+room+'/ws')
  socket=ws
  ws.onopen=()=>{if(socket===ws&&!parked)tell('')}
  const heartbeat=()=>{
    clearTimeout(roomHeartbeat)
    roomHeartbeat=window.setTimeout(()=>{
      if(socket!==ws||ws.readyState!==WebSocket.OPEN)return
      ws.send('ping')
      roomHeartbeat=window.setTimeout(()=>{
        if(socket!==ws)return
        roomSocketReady=false
        ws.close()
        void sync()
      },8000)
    },15_000)
  }
  ws.onmessage=event=>{
    if(socket!==ws)return
    if(event.data==='pong'){heartbeat();return}
    const update=JSON.parse(event.data) as {version?:number;keepalive?:boolean}
    if(update.keepalive){
      roomSocketReady=true
      roomFailures=0
      heartbeat()
    }
    if(typeof update.version==='number')void sync(true)
  }
  ws.onclose=()=>{
    if(socket!==ws)return
    socket=null
    clearTimeout(roomHeartbeat)
    roomSocketReady=false
    if(!parked)tell('Reconnecting…')
    if(roomFailures===0)void sync(true)
    const connection=roomConnection
    const delay=Math.min(30_000,2600*2**Math.min(roomFailures++,4))
    roomReconnect=window.setTimeout(()=>{if(connection===roomConnection)wire(room)},delay)
  }
}
async function online(room:string){
  closeRoom();mode='online';id=room;m=null;selected=null;absolve=false;review=null;seed=initial();seat=null;info=null;tab='Moves';status='';focus=4
  const connection=roomConnection
  gameChat=undefined;botChatRequested=false;waitingForRound=false
  history.replaceState({},'','/?game='+room)
  render();window.scrollTo(0,0);await login()
  if(connection===roomConnection){await sync();if(connection===roomConnection)wire(room)}
}
setInterval(()=>{
  if(id&&!roomSocketReady&&(!info?.control.days||(!document.hidden&&Date.now()-lastSync>=15_000)))void sync()
},2400)
async function refreshDaily(){
  if(!session?.account||dailyLoading||dailyBusy)return
  dailyLoading=true
  try{
    dailyLobby=await api<DailyLobby>('daily')
    const list=$('#daily-list')
    if(list)list.innerHTML=dailyList()
  }catch(e){
    if(!dailyLobby){
      dailyMessage=(e as Error).message
      $('#daily-status')?.replaceChildren(dailyMessage)
      const list=$('#daily-list')
      if(list)list.innerHTML=dailyList()
    }
  }finally{dailyLoading=false}
}
async function openDaily(){
  if(mode!=='home')goHome()
  else void cancel()
  playTab='daily';dailyMessage=''
  history.replaceState({},'','/#daily')
  render()
  await login()
  if(mode==='home'&&playTab==='daily'){render();await refreshDaily()}
}
async function dailyAction(action:'find'|'invite'|'cancel'){
  if(dailyBusy||mode!=='home'||playTab!=='daily')return
  if(!(await login()).account){signIn();return}
  dailyBusy=true;dailyMessage='';render()
  try{
    const response=await api<{id?:string;queued?:number}>('daily',{action,days:dailyChoice,requestId:crypto.randomUUID(),bishops:bishopRules})
    if(mode!=='home'||playTab!=='daily')return
    if(response.id){await online(response.id);return}
    dailyMessage=response.queued?'You can leave this page while the search continues.':''
  }catch(e){dailyMessage=(e as Error).message}
  finally{
    dailyBusy=false
    if(mode==='home'&&playTab==='daily'){render();await refreshDaily()}
  }
}
setInterval(()=>{if(mode==='home'&&playTab==='daily'&&!document.hidden)void refreshDaily()},15_000)
async function search(){
  await login()
  if(queue||mode!=='home')return
  const c=presets[choice]
  if(!flexible&&!c.seconds){tell('Choose a timed control for matchmaking.');return}
  const ticket={...withBishops(c,bishopRules),rated,flexible,searchId:crypto.randomUUID()}
  const current=++generation
  queue=ticket
  const label=(ticket.rated?'Ranked':'Casual')+' · '+(ticket.flexible?'Any popular clock':clockLabel(ticket))+rulesTag(ticket.bishops)
  const started=Date.now()
  let failures=0
  status='Searching '+label+'…'
  render()
  const poll=async()=>{
    if(queue!==ticket||current!==generation)return
    clearTimeout(queueTimer)
    try{
      const found=await api<{id?:string;bot?:Control;cancelled?:boolean}>('queue',{...ticket,acceptBot:ticket.rated})
      if(current!==generation||queue!==ticket)return
      if(found.id){queue=null;await online(found.id)}
      else if(found.bot){
        queue=null
        human=Math.random()<.5?'white':'black'
        local('bot',found.bot,true)
      }
      else if(found.cancelled){queue=null;status='Search cancelled.';render()}
      else {
        failures=0
        const seconds=Math.floor((Date.now()-started)/1000)
        tell('Searching '+label+' · '+seconds+'s')
        clearTimeout(queueTimer)
        queueTimer=window.setTimeout(poll,2100)
      }
    }catch(e){
      if(current!==generation||queue!==ticket)return
      if(++failures<=3){tell('Reconnecting to '+label+'…');queueTimer=window.setTimeout(poll,3000);return}
      queue=null;status=(e as Error).message;render()
    }
  }
  await poll()
}
async function cancel(){
  const ticket=queue
  queue=null;generation++;clearTimeout(queueTimer)
  if(ticket){await api('queue',{...ticket,cancel:true}).catch(()=>{});if(mode==='home'){status='';render()}}
}
function animateVanished(pieces:readonly Piece[]):number{
  if(!pieces.length||prefs.motion||prefs.speed==='off')return 0
  const duration=prefs.speed==='fast'?320:620
  for(const piece of pieces){
    const tile=$('[data-square="'+piece.square+'"]')
    if(!tile)continue
    const marker=document.createElement('span')
    marker.className='self-capture'
    marker.setAttribute('aria-hidden','true')
    marker.innerHTML='<span class="piece '+piece.side+'">'+art(piece.kind,piece.side)+'</span>'
    tile.appendChild(marker)
    const collapse=marker.animate([
      {transform:'translateX(0) scale(1)',opacity:1},
      {transform:'translateX(-5%) rotate(-5deg) scale(1.03)',opacity:1,offset:.19},
      {transform:'translateX(5%) rotate(5deg) scale(1.03)',opacity:1,offset:.34},
      {transform:'translateY(22%) scale(.70,.40)',opacity:.72,offset:.60},
      {transform:'translateY(35%) scale(.12,.07)',opacity:0},
    ],{duration,easing:'ease-in-out',fill:'forwards'})
    void collapse.finished.then(()=>marker.remove(),()=>marker.remove())
    for(const [dx,dy] of [[-26,-18],[-16,-29],[0,-32],[15,-26],[26,-17],[11,8],[-12,8]]){
      const dust=document.createElement('i')
      dust.className='remorse-ash'
      dust.setAttribute('aria-hidden','true')
      tile.appendChild(dust)
      const scatter=dust.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:.86},
        {transform:'translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px)) scale(.22)',opacity:0}],
        {delay:duration*.4,duration:duration*.58,fill:'both',easing:'ease-out'})
      void scatter.finished.then(()=>dust.remove(),()=>dust.remove())
    }
  }
  return duration+35
}
function rollDice(duration:number){
  for(const tray of document.querySelectorAll('[data-roll]')){
    const reel=tray.querySelector<HTMLElement>('[data-die]')
    if(!reel?.getClientRects().length)continue
    const labels=tray.querySelectorAll('[data-roll-label],[data-mood-line]')
    const final=reel.textContent
    const strip=document.createElement('span')
    strip.className='dice-strip'
    for(const index of [2,4,1,5,3,0]){
      const frame=document.createElement('span')
      frame.textContent=dice[index]
      strip.appendChild(frame)
    }
    reel.replaceChildren(strip)
    labels.forEach(label=>label.classList.add('awaiting'))
    const frames=strip.animate([{transform:'translateY(0)'},{transform:'translateY(-83.33%)'}],{duration,easing:'steps(5,end)'})
    reel.animate([{transform:'rotate(-25deg) scale(.8)'},{transform:'rotate(20deg) scale(1.08)'},{transform:'rotate(-12deg)'},{transform:'none'}],{duration})
    void frames.finished.then(()=>{
      if(!reel.isConnected)return
      reel.textContent=final
      labels.forEach(label=>label.classList.remove('awaiting'))
    },()=>{})
  }
}
function effects(match:Match):number{
  if(match.version<=soundVersion)return 0
  soundVersion=match.version
  const e=match.log.at(-1)?.event
  if(!e)return 0
  const vanishedDelay=animateVanished(e.vanished)
  function tone(hz:number,down:number,duration:number,delay:number,wave:OscillatorType){
    if(!audio||audio.state!=='running'||!prefs.volume)return
    const time=audio.currentTime+delay, oscillator=audio.createOscillator(), gain=audio.createGain()
    oscillator.type=wave;oscillator.frequency.setValueAtTime(hz,time);oscillator.frequency.exponentialRampToValueAtTime(down,time+duration)
    gain.gain.setValueAtTime(.12*prefs.volume/100,time);gain.gain.exponentialRampToValueAtTime(.001,time+duration)
    oscillator.connect(gain).connect(audio.destination);oscillator.start(time);oscillator.stop(time+duration)
  }
  if(prefs.uiSound&&!e.capture)tone(200,85,.08,0,'triangle')
  if(e.capture&&prefs.yells){tone(520,95,.26,0,'sawtooth');tone(770,210,.22,0,'triangle')}
  if(e.roll&&prefs.diceSound)for(let i=0;i<3;i++)tone(300+i*90,100,.05,i*.055,'square')
  if(e.vanished.length&&prefs.uiSound)tone(165,48,.30,.10,'triangle')
  if(prefs.motion||prefs.speed==='off'||e.action.type==='end')return vanishedDelay
  const duration=prefs.speed==='fast'?145:350
  const tile=$('[data-square="'+e.action.to+'"]')
  tile?.querySelector('.piece')?.animate([{transform:'translateY(-10%) scale(1.12)'},{transform:'none'}],{duration})
  if(prefs.moodMotion)for(const effect of e.effects??[]){
    const square=$<HTMLElement>('.board [data-square="'+effect.square+'"]')
    if(!square)continue
    const flare=document.createElement('span')
    flare.className='mood-flare '+(effect.mood??'normal')+(effect.kind==='absolution'?' absolution':'')
    flare.textContent=ruleEffectText[effect.kind]
    flare.setAttribute('aria-hidden','true')
    square.appendChild(flare)
    void flare.animate([{opacity:0,transform:'translate(-50%, 6px)'},{opacity:1,transform:'translate(-50%, -2px)',offset:.18},{opacity:1,transform:'translate(-50%, -8px)',offset:.78},{opacity:0,transform:'translate(-50%, -15px)'}],{duration:1200}).finished.then(()=>flare.remove(),()=>flare.remove())
  }
  if(e.capture&&(e.roll||!e.effects?.length)){
    const state=e.captureState
    const landed=at(match.game,e.action.to)
      const mood=e.roll?e.mood??'normal':state?.mood??e.mood??landed?.mood??'normal'
    const spinDuration=prefs.speed==='fast'?245:590
    if(e.roll&&prefs.diceMotion)rollDice(spinDuration)
    if(tile&&prefs.moodMotion&&(e.roll||match.game.rulesVersion<4||e.mood)){
      const flare=document.createElement('span')
      flare.className='mood-flare '+mood
      flare.textContent=e.roll===6?'Goes Berserk':moodNames[mood]
      flare.setAttribute('aria-hidden','true')
      tile.appendChild(flare)
      const delay=e.roll&&prefs.diceMotion?spinDuration:0
      const squiggle={
        devastated:[{transform:'translateY(-8%)'},{transform:'translateY(12%) scale(.96,.72)'},{transform:'none'}],
        guilty:[{transform:'rotate(-9deg)'},{transform:'rotate(9deg)'},{transform:'none'}],
        normal:[{transform:'scale(.95)'},{transform:'scale(1.12)'},{transform:'none'}],
        psychopath:[{transform:'rotate(-8deg) scale(1.12)'},{transform:'rotate(7deg) scale(1.22)'},{transform:'none'}],
        bloodlust:[{transform:'scale(.92)'},{transform:'scale(1.26)'},{transform:'none'}],
      }
      tile.querySelector('.piece')?.animate(squiggle[mood],{delay,duration:540})
      const reveal=flare.animate([{opacity:0,transform:'translate(-50%, 9px)'},{opacity:1,transform:'translate(-50%, -3px)',offset:.2},{opacity:1,transform:'translate(-50%, -8px)',offset:.73},{opacity:0,transform:'translate(-50%, -15px)'}],{delay,duration:1300,fill:'both'})
      void reveal.finished.then(()=>flare.remove(),()=>flare.remove())
    }
  }
  if(e.action.type==='absolve')tile?.animate([{filter:'brightness(1.7)'},{filter:'none'}],{duration})
  if(!e.capture)return vanishedDelay
  const delay=Math.max(vanishedDelay,e.roll&&prefs.diceMotion?(prefs.speed==='fast'?265:610):duration)
  if(prefs.shake) $('.board')?.animate([{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'none'}],{duration})
  if(prefs.flash)tile?.animate([{filter:'brightness(1.4)'},{filter:'none'}],{duration:160})
  const layer=$('#particles'), rect=tile?.getBoundingClientRect(), origin=layer?.getBoundingClientRect()
  if(!layer||!rect||!origin||prefs.blood==='off')return delay
  for(let i=0;i<(prefs.blood==='full'?20:8);i++){
    const pixel=document.createElement('i')
    pixel.style.left=(rect.x-origin.x+rect.width/2)+'px';pixel.style.top=(rect.y-origin.y+rect.height/2)+'px'
    layer.appendChild(pixel)
    void pixel.animate([{opacity:1},{transform:'translate('+((Math.random()-.5)*104)+'px,'+((Math.random()-.4)*100)+'px)',opacity:0}],{duration:duration+160}).finished.then(()=>pixel.remove(),()=>pixel.remove())
  }
  return delay
}
function offlineStep(side:Side,action:Command,roll?:()=>number){
  if(!m)return false
  const knownRoll=practicePuzzle!==undefined&&mode==='bot'&&side===human&&!m.log.some(entry=>entry.event?.side===human&&entry.event.roll)
    ?puzzleAt(practicePuzzle).face:undefined
  const next=command(m,side,action,Date.now(),roll??(knownRoll===undefined?undefined:()=>knownRoll))
  if(!next){tell('That action is unavailable.');return false}
  const sideChanged=next.game.side!==m.game.side
  const before=m.game
  if(mode!=='bot-exhibition')past.push(m)
  future=[];m=next
  if(mode==='local'&&prefs.autoFlip&&sideChanged)flipped=m.game.side==='black'
  rememberBot()
  if(!parked){
    status=next.game.rulesVersion>=4&&next.log.at(-1)?.action?.type==='absolve'
      &&mode!=='bot-exhibition'&&(mode!=='bot'||next.game.side===human)?passivePrompt:''
    render()
    const delay=effects(next)
    scheduleResult(next,delay)
    const played=next.log.at(-1)?.event
    if(coaching&&mode==='bot'&&played)showLessons(coachTopics(before,next.game,played,human),delay+500)
  }
  return true
}
function bot(){
  const automatic=activeKind()==='bot-exhibition'
  if(!m||m.game.result||coachPaused||(!automatic&&(activeKind()!=='bot'||m.game.side===human)))return
  if(automatic&&(!session?.admin||!exhibition))return
  const current=m
  const currentKind=activeKind()
  const isCurrent=()=>activeKind()===currentKind&&m===current
  const elo=automatic?exhibition![current.game.side].elo:selectedBotElo
  const delay=automatic?600:quickBot?thinkTime(current,remaining(current,current.game.side,today())):230
  let level=botLevel()
  if(automatic||!quickBot&&practicePuzzle===undefined){
    const selectedLevel=practiceDifficulty(elo,Math.random,current.game.bishops)
    if(selectedLevel)level=selectedLevel
    else{
      const moves=legal(current.game)
      const action=moves[Math.floor(Math.random()*moves.length)]
      window.setTimeout(()=>{
        if(isCurrent()&&action){offlineStep(current.game.side,action);bot()}
      },delay)
      return
    }
  }
  botAgent?.terminate()
  const worker=new Worker(new URL('./bot-worker.ts',import.meta.url),{type:'module'})
  botAgent=worker
  const commit=(action:Action|undefined)=>{
    worker.terminate()
    if(botAgent===worker)botAgent=null
    if(!isCurrent()||!action)return
    window.setTimeout(()=>{
      if(!isCurrent()||!action)return
      offlineStep(current.game.side,action)
      bot()
    },delay)
  }
  worker.onmessage=(event:MessageEvent<Action|undefined>)=>commit(event.data)
  worker.onerror=()=>{
    worker.terminate()
    if(botAgent!==worker||!isCurrent())return
    botAgent=null
    void import('./bot.ts').then(({chooseMove})=>{
      if(isCurrent())commit(chooseMove(current.game,level))
    }).catch(()=>tell('The bot could not choose a move. Try restarting the game.'))
  }
  worker.postMessage({game:current.game,difficulty:level})
}
let selectedBotElo=900
const practiceClocks=[presets[0],presets[3],presets[7],{seconds:0,increment:0}]
let playingScientist:ScientistBot|undefined
let exhibition:Record<Side,ScientistBot>|undefined
let pickedScientist:ScientistBot|undefined=scientistBots.find(bot=>bot.id==='newton')
let pickerClock=3
let pickerColor:Side|'random'='white'
let pickerElo=900

function openBotPicker(){
  parkGame()
  void cancel()
  mode='bot-picker'
  history.replaceState({},'','/#bots')
  render()
  window.scrollTo(0,0)
}

function botPicker(){
  const position=initial()
  const board=(pickerColor==='black'?grid.slice().reverse():grid).map(sq=>{
    const piece=at(position,sq)
    return '<span class="sq '+((file(sq)+rank(sq))%2?'light':'dark')+'">'+
      (piece?'<span class="piece '+piece.side+'">'+art(piece.kind,piece.side)+'</span>':'')+'</span>'
  }).join('')
  const picked=pickedScientist
  const selected='<div class="scientist-selection">'+(picked?scientistPortrait(picked):'')+
    '<div><h2>'+safe(picked?.name??'Custom engine')+'</h2><p>'+ (picked?.elo??pickerElo) +' target Elo</p></div></div>'
  const beaten=defeatedBots()
  const roster=scientistBots.map(bot=>'<button type="button" class="scientist-card" data-scientist="'+bot.id+'" aria-pressed="'+(picked===bot)+'" '+
    'aria-label="'+safe(bot.name)+', '+bot.elo+' Elo'+(beaten.includes(bot.id)?', defeated':'')+'">'+
    scientistPortrait(bot)+'<span>'+safe(bot.label)+'</span><small>'+bot.elo+'</small>'+
    (beaten.includes(bot.id)?'<small class="bot-defeated">Defeated</small>':'')+'</button>').join('')
  const colors=['white','black','random'] as const
  return '<main class="bot-lab"><section class="bot-lab-board"><h1>Practice vs bot</h1><div class="board '+prefs.theme+'" role="img" aria-label="Chess starting position">'+board+'</div></section>'+
    '<section class="bot-lab-roster" aria-labelledby="bot-roster-title"><h2 id="bot-roster-title">Choose an opponent</h2>'+selected+
    '<div class="scientist-grid" aria-label="Scientist opponents">'+roster+'</div>'+
    '<form id="bot-form"><div class="bot-lab-options"><label>Clock <select name="clock">'+
    practiceClocks.map((control,i)=>'<option value="'+i+'" '+(i===pickerClock?'selected':'')+'>'+clockLabel(control)+'</option>').join('')+
    '</select></label><label>Play as <select name="color">'+colors.map(color=>'<option value="'+color+'" '+(color===pickerColor?'selected':'')+'>'+ (color==='random'?'Random':cap(color))+'</option>').join('')+
    '</select></label></div>'+rulesToggle()+
    (picked?'<button type="button" class="link" data-scientist="engine">Custom engine</button>':'<label class="bot-lab-range">Target Elo <input name="level" type="range" min="100" max="'+maxScientistElo+'" value="'+pickerElo+'"></label>'+
      '<label>Exact target Elo <input name="exact-level" type="number" required min="100" max="'+maxScientistElo+'" value="'+pickerElo+'"></label>')+
    '<button class="primary full">Play '+(picked?.label??'custom engine')+'</button></form>'+
    '<details class="bot-rating-details"><summary>Rating comparison</summary><form id="bot-rating-comparison">'+
    '<div class="bot-lab-options"><label>Your rating <input type="number" name="reference" min="100" max="4000" required value="1500"></label>'+
    '<label>Ranked pool <select name="pool"><option>Blitz</option><option>Bullet</option><option>Rapid</option></select></label></div>'+
    '<button type="submit">Compare ratings</button><div role="status"><p data-bot-comparison></p><p data-bot-observed></p></div></form>'+
    '<p>Percentiles use active Remorse Chess accounts. The Elo model estimates your score, with a draw worth half a point. Bot ratings are practice targets.</p></details>'+
    (canResume()?button('resume-game',retroIcon('play')+' Resume game','resume-game full'):'')+'</section></main>'
}
async function compareBotRatings(form:HTMLFormElement){
  const data=new FormData(form)
  const reference=Number(data.get('reference'))
  const group=String(data.get('pool'))
  const target=pickedScientist?.elo??pickerElo
  form.querySelector('[data-bot-observed]')!.textContent=observedPracticeOdds(target,reference,bishopRules)
  const expected=100/(1+10**((target-reference)/400))
  const output=form.querySelector<HTMLElement>('[data-bot-comparison]')!
  const score=expected.toFixed(1)+'% expected score for you ('+reference+' vs. '+target+' Elo).'
  const loading=score+' Loading '+group+' percentiles…'
  output.textContent=loading
  try{
    await login()
    const {first,counts}=await api<{first:number;counts:number[]}>('rating-distribution?pool='+encodeURIComponent(group))
    if(!output.isConnected||output.textContent!==loading)return
    const rows=ratingDistribution(counts,first,100)
    const total=counts.reduce((sum,count)=>sum+count,0)
    const bucket=Math.floor((target-first)/100)
    const lower=bucket<=0?0:rows[Math.min(bucket-1,rows.length-1)]?.percentile??0
    const upper=bucket<0?0:rows[bucket]?.percentile??100
    const percentile=lower.toFixed(1)+(lower===upper?'':'–'+upper.toFixed(1))+'%'
    output.textContent=score+(total?' The '+target+' target falls at the '+percentile+' cumulative percentile in '+group+' ('+total.toLocaleString()+' accounts).':' No active ratings in '+group+' yet.')
  }catch{
    if(output.textContent===loading)output.textContent=score+' Ranked percentiles are temporarily unavailable.'
  }
}
async function showAccounts(){
  const user=await login()
  if(!user.canSwitchAccounts)return
  if(user.addingAccount){signIn();return}
  modal('<h2>Switch account</h2><p id="saved-accounts-status" role="status">Loading accounts…</p>','accounts')
  const message=$('#saved-accounts-status')
  try{
    const saved=await api<SavedAccounts>('auth/accounts')
    if(!message?.isConnected||!$<HTMLDialogElement>('#modal')?.open)return
    const accounts=saved.accounts.map(entry=>{
      const account=safe(entry.id), name=safe(entry.name)
      return '<li><span class="saved-account-emblem" aria-hidden="true">'+retroIcon('profile')+'</span><strong>'+name+'</strong>'+
        (entry.current?'<span class="saved-account-current">Active</span>':
          '<button aria-label="Switch to '+name+'" data-saved-account="'+account+'" data-account-action="switch">Switch</button>')+
        (entry.removable?'<button aria-label="Remove '+name+' from this browser" data-saved-account="'+account+'" data-account-action="remove">Remove</button>':'')+'</li>'
    }).join('')
    modal('<h2>Switch account</h2><p>'+saved.accounts.length+' of '+saved.limit+' accounts saved in this browser.</p>'+
      '<ul class="saved-accounts">'+accounts+'</ul><div class="tools">'+
      (saved.canAdd?button('account-add','Add account','primary',saved.accounts.length>=saved.limit):'')+
      (saved.accounts.length>1?button('logout','Sign out of all'):'')+'</div>'+
      (saved.canAdd&&saved.accounts.length>=saved.limit?'<p>Remove a saved account to add another.</p>':'')+
      '<p id="saved-accounts-status" role="status"></p>','accounts')
  }catch(e){if(message)message.textContent=e instanceof Error?e.message:'Couldn’t load saved accounts.'}
}
async function changeAccount(action:'add'|'cancel'|'switch'|'remove',account?:string){
  const dialog=$<HTMLDialogElement>('#modal')!
  const controls=[...dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
  const message=$('#saved-accounts-status')
  if(dialog.dataset.accountBusy)return
  dialog.dataset.accountBusy='true'
  controls.forEach(control=>{control.disabled=true})
  try{
    await api('auth/accounts/'+action,account?{account}:{})
    if(action==='remove')await showAccounts()
    else reloadForAccount(action==='add'?'/#accounts':'/#profile')
  }catch(e){
    if(action==='cancel'){
      session=null
      const current=await login().catch(()=>null)
      if(current&&!current.addingAccount){reloadForAccount('/');return}
    }
    if(message)message.textContent=e instanceof Error?e.message:'Couldn’t update saved accounts.'
  }finally{
    delete dialog.dataset.accountBusy
    controls.forEach(control=>{control.disabled=false})
  }
}
function cancelAddAccount(){
  return session?.addingAccount?'<div class="tools">'+button('account-cancel','Cancel and return to admin','link')+
    '</div><p id="saved-accounts-status" role="status"></p>':''
}
function signIn(){
  const adding=session?.addingAccount===true
  modal((adding?'<h2>Add account</h2><p>Sign in to another account to save it in this browser.</p>':'<h2>Sign in</h2>')+
    (session?.passwordReady?'<form id="password-login" class="auth-form">'+authEmailField()+
      '<label>Password <input type="password" name="password" autocomplete="current-password" maxlength="256" required></label> '+
      '<button class="primary">Sign in</button><p id="email-status" role="status"></p></form>':'')+
    '<div class="tools">'+
    (session?.emailReady?button('email-sign-in','Email me a sign-in link')+button('email-reset','Forgot or need a password?'):'')+
    (session?.passkeys?button('passkey-login','Sign in with a passkey'):'')+
    (adding&&session?.signIn?'<a href="/api/auth/start">Sign in with GitHub</a>':'')+
    '</div><p class="auth-status" role="status" id="auth-status"></p><h3>Create an account</h3><div class="tools">'+
    (session?.emailReady?button('email-signup','Sign up with email'):'')+
    (session?.passkeys?button('passkey-signup','Sign up with a passkey'):'')+'</div>'+cancelAddAccount())
}
let emailCode=''
type EmailFlow='sign-in'|'signup'|'reset'|'link'
function authEmailField(email=''){
  return '<label>Email address <input type="email" name="email" autocomplete="username" maxlength="254" value="'+safe(email)+'" required></label> '
}
function emailForm(flow:EmailFlow,label:string,email=''){
  return '<form id="email-start" class="auth-form" data-flow="'+flow+'">'+authEmailField(email)+
    '<button class="primary">'+label+'</button><p id="email-status" role="status"></p></form>'
}
function emailDialog(flow:Exclude<EmailFlow,'link'>){
  const email=$<HTMLInputElement>('#password-login input[name="email"]')?.value
  const details={
    'sign-in':['Sign in with an email link','Open the link on any device to sign in.','Send sign-in link'],
    signup:['Sign up with email','Verify your email first, then choose a player name and password.','Send verification link'],
    reset:['Set or reset your password','We’ll email a link to choose a password for your existing account.','Send password link'],
  }[flow]
  const instructions=session?.addingAccount?'Open the link in this browser to add the account.':details[1]
  modal('<h2>'+details[0]+'</h2><p>'+instructions+'</p>'+emailForm(flow,details[2],email)+
    (session?.account?'':button('sign-in','Back to sign in','link')))
}
function passkeySignup(){
  modal('<h2>Sign up with a passkey</h2><p>Use a passkey from your device or password manager.</p>'+
    '<form id="passkey-register" class="auth-form"><label>Player name <input name="handle" autocomplete="nickname" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_\\-]{3,20}"></label> <button class="primary">Create account</button></form>'+
    '<p class="auth-status" role="status" id="auth-status"></p>'+button('sign-in','Back to sign in','link'))
}
function linkEmail(){
  modal('<h2>Add email sign-in</h2><p>Use your email to sign back into this account and keep your rating. Open the verification link on any device.</p>'+emailForm('link','Send verification link'))
}
async function sendEmailLink(form:HTMLFormElement){
  const statusNode=form.querySelector<HTMLElement>('#email-status')!
  const submit=form.querySelector<HTMLButtonElement>('button')!
  if(submit.disabled)return
  submit.disabled=true
  statusNode.textContent='Sending your link…'
  try{
    const email=String(new FormData(form).get('email')??'')
    const flow=form.dataset.flow as EmailFlow
    await api('auth/email/start',{email,link:flow==='link',purpose:flow==='link'?undefined:flow})
    statusNode.textContent=flow==='reset'||flow==='sign-in'
      ?'If '+email+' is registered, check your inbox for a link. It expires in 15 minutes.'
      :'Check '+email+' for a link. It expires in 15 minutes.'
  }catch(e){statusNode.textContent=e instanceof Error?e.message:'Couldn’t send the link.'}
  finally{submit.disabled=false}
}
async function emailRedeem(){
  modal('<h2>Continue with email</h2><p id="email-status" role="status">Checking your link…</p>')
  const pending=$('#email-status')
  if(!pending)return
  try{
    await login()
    const details=await api<{kind:EmailFlow;accountName?:string;switchRequired?:boolean}>('auth/email/inspect',{code:emailCode})
    if(!pending.isConnected||!$<HTMLDialogElement>('#modal')?.open)return
    if(details.kind==='link'){
      const name=safe(details.accountName)
      const text=details.switchRequired
        ?'<p>This link is for <b>'+name+'</b>. Sign out of the current account and reopen this email link to continue.</p>'
        :'<p>Add this email to <b>'+name+'</b> and sign in on this device. Continue only if this is your Remorse Chess account.</p>'
      modal('<h2>Verify your email</h2>'+text+
        (details.switchRequired?'':button('email-confirm','Verify and sign in','primary'))+'<p id="email-status" role="status"></p>')
    }else if(details.switchRequired){
      modal('<h2>Switch accounts</h2><p>Sign out of the current account and reopen the email link to continue.</p>'+button('logout','Sign out'))
    }else if(details.kind==='signup'||details.kind==='reset'){
      emailPasswordForm(details.kind)
    }else modal('<h2>Sign in with email</h2>'+button('email-confirm','Sign in','primary')+'<p id="email-status" role="status"></p>'+cancelAddAccount())
  }catch(e){pending.textContent=e instanceof Error?e.message:'Couldn’t open the link.'}
}
function emailPasswordForm(flow:'signup'|'reset'){
  const signup=flow==='signup'
  modal('<h2>'+(signup?'Finish creating your account':'Choose a new password')+'</h2><form id="email-finish" class="auth-form">'+
    (signup?'<label>Player name <input name="handle" autocomplete="nickname" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_\\-]{3,20}"></label>':'')+
    '<label>Password <input type="password" name="password" autocomplete="new-password" required minlength="'+minPasswordLength+'" maxlength="256" aria-describedby="password-length"></label>'+
    '<p id="password-length">Use at least '+minPasswordLength+' characters.</p>'+
    '<button class="primary">'+(signup?'Create account':'Save password and sign in')+'</button><p id="email-status" role="status"></p></form>'+cancelAddAccount())
}
async function completeEmailSignIn(){
  emailCode=''
  if(session?.addingAccount){reloadForAccount('/#profile');return}
  session=null
  await login()
  rated=false
  status='Signed in. Select Ranked when you want a rated game.'
  $<HTMLDialogElement>('#modal')?.close()
  if(mode==='account'&&accountTab==='tournaments'&&tournamentPage){
    await account('tournaments',tournamentPage.id,tournamentPage.invite)
    return
  }
  render()
}
async function passwordSignIn(form:HTMLFormElement){
  const statusNode=form.querySelector<HTMLElement>('#email-status')!
  const submit=form.querySelector<HTMLButtonElement>('button')!
  if(submit.disabled)return
  submit.disabled=true
  statusNode.textContent='Signing in…'
  try{
    const data=new FormData(form)
    await login()
    await api('auth/email/password',{email:data.get('email'),password:data.get('password')})
    await completeEmailSignIn()
  }catch(e){statusNode.textContent=e instanceof Error?e.message:'Couldn’t sign in.'}
  finally{submit.disabled=false}
}
async function finishEmail(name?:string,password?:string){
  const statusNode=$('#email-status')
  if(!statusNode||statusNode.dataset.busy)return
  statusNode.dataset.busy='1'
  statusNode.textContent='Checking your link…'
  try{
    await login()
    const result=await api<{ok?:boolean;needsName?:boolean}>('auth/email/finish',{code:emailCode,name,password})
    if(result.needsName){
      emailPasswordForm('signup')
      return
    }
    await completeEmailSignIn()
  }catch(e){statusNode.textContent=e instanceof Error?e.message:'Couldn’t use the link.'}
  finally{delete statusNode.dataset.busy}
}
async function passkey(action:'register'|'login',name?:string){
  const statusNode=$('#auth-status')
  if(!statusNode||statusNode.dataset.busy)return
  statusNode.dataset.busy='true'
  statusNode.textContent='Waiting for your passkey…'
  try{
    const {startRegistration,startAuthentication}=await import('@simplewebauthn/browser')
    const response=action==='register'
      ?await startRegistration({optionsJSON:await api<PublicKeyCredentialCreationOptionsJSON>('auth/passkey/start',{action,name})})
      :await startAuthentication({optionsJSON:await api<PublicKeyCredentialRequestOptionsJSON>('auth/passkey/start',{action})})
    await api('auth/passkey/finish',{action,response})
    if(session?.addingAccount){reloadForAccount('/#profile');return}
    session=null
    await login()
    $<HTMLDialogElement>('#modal')?.close()
    if(mode==='account'&&accountTab==='tournaments'&&tournamentPage){
      await account('tournaments',tournamentPage.id,tournamentPage.invite)
      return
    }
    if(mode==='home'){rated=false;status='Ranked play is unlocked. Select Ranked to search for a rated game.'}
    render()
  }catch(e){statusNode.textContent=e instanceof Error?e.message:'Passkey sign-in failed.'}
  finally{delete statusNode.dataset.busy}
}
async function send(action:Command){
  if(!m||mode==='bot-exhibition'||review!==null||busy)return
  selected=null;absolve=false
  if(mode==='online'){
    const room=id;busy=true
    try{
      const data=await api<Snapshot>('room/'+room+'/command',{action,version:m.version,id:crypto.randomUUID()})
      busy=false
      if(id===room)apply(data)
    }
    catch(e){if(id===room){tell((e as Error).message);void sync()}}
    finally{busy=false}
    return
  }
  const side=mode==='bot'&&action.type==='resign'?human:action.type==='accept'||action.type==='decline'?opposite(m.offer??m.game.side):m.game.side
  if(!offlineStep(side,action))return
  if(mode==='bot')bot()
}
function confirmAction(action:Action){
  const p=action.type==='move'&&m&&at(m.game,action.to)
  // Capturing your own king loses the game, so this always asks first.
  if(p&&p.side===m?.game.side&&(prefs.confirm||p.kind==='k')){
    modal('<h2>Capture your own '+labels[p.kind].toLowerCase()+'?</h2><p>'+(p.kind==='k'?'You will lose the game.':'This is a Bloodlusted capture.')+'</p><button class="primary" id="confirm">Capture</button>')
    $('#confirm')!.onclick=()=>{$<HTMLDialogElement>('#modal')?.close();void send(action)}
  }else void send(action)
}
function square(sq:number,fromDrag=false){
  if(!m||!canAct())return
  const choices=selected===null?[]:legal(m.game,selected).filter(a=>a.type!=='end'&&a.to===sq)
  const heal=choices.find(a=>a.type==='absolve')
  if(heal&&!fromDrag){
    const kind=labels[at(m.game,sq)!.kind].toLowerCase()
    modal('<h2>Absolve the '+kind+' on '+name(sq)+'?</h2><p>'+(m.game.rulesVersion>=4?'The bishop stays in place. After absolving, make a board move to finish your turn.':'The bishop stays in place and uses this turn to heal the piece.')+'</p>'+
      '<div class="tools"><button class="primary" id="confirm-heal">Absolve</button><button id="select-heal-target">Select piece instead</button></div>')
    $('#confirm-heal')!.onclick=()=>{$<HTMLDialogElement>('#modal')?.close();void send(heal)}
    $('#select-heal-target')!.onclick=()=>{$<HTMLDialogElement>('#modal')?.close();selected=sq;absolve=false;render()}
    return
  }
  if(absolve){tell('Tap a green circle to absolve that piece.');return}
  const options=choices.filter(a=>a.type==='move')
  if(options.length>1){
    promotion=options
    modal('<h2>Promote pawn</h2><div class="tools">'+options.map((a,i)=>'<button data-promotion="'+i+'">'+labels[(a as {promotion:Kind}).promotion]+'</button>').join('')+'</div>')
  }else if(options.length)confirmAction(options[0])
  else if(fromDrag)tell('That destination is unavailable.')
  else{
    const p=at(m.game,sq)
    if(selected!==null&&p?.side!==m.game.side&&!options.length){tell('That destination is unavailable.');return}
    selected=p?.side===m.game.side&&selected!==sq?sq:null;absolve=false;status='';render()
  }
}
async function openDistribution(node:HTMLElement){
  node.innerHTML=workspaceHeading('Rating distribution','See how player ratings are spread across each time control.','q')+
    '<form class="rating-filters"><label>Time control<select name="pool"><option>Bullet</option><option selected>Blitz</option><option>Rapid</option><option>Daily</option></select></label></form>'+
    '<div class="rating-trend" data-distribution></div><p><a href="https://lichess.org/stat/rating/distribution/blitz">View Lichess rating distributions</a></p>'
  const form=node.querySelector('form')!
  const output=node.querySelector<HTMLElement>('[data-distribution]')!
  let request=0
  const refresh=async()=>{
    const version=++request
    const fields=new FormData(form)
    const group=String(fields.get('pool'))
    output.textContent='Loading distribution…'
    try{
      const snapshot=await api<{first:number;counts:number[];time:number}>('rating-distribution?pool='+group)
      if(version!==request||!node.isConnected)return
      const {first,counts,time}=snapshot
      const total=counts.reduce((n,value)=>n+value,0)
      const desc='Established accounts with rating activity in the last 90 days · '+new Date(time).toLocaleDateString()
      output.innerHTML='<p>'+safe(desc)+'</p><p>'+total.toLocaleString()+' players</p>'
      if(!total){output.insertAdjacentHTML('beforeend','<p>No established ratings in this pool yet.</p>');return}
      const rows=ratingDistribution(counts,first,100)
      const peak=Math.max(...counts)
      const width=475/rows.length
      output.insertAdjacentHTML('beforeend',
        '<svg class="rating-chart" viewBox="0 0 575 155" role="img" aria-label="Player count bars and cumulative rating percentile. See the table for exact bucket totals.">'+
        '<text x="5" y="16" fill="currentColor">'+peak.toLocaleString()+'</text><text x="527" y="16" fill="currentColor">100%</text>'+
        rows.map(({count},i)=>'<rect x="'+(50+width*i)+'" y="'+(130-count*113/peak)+'" width="'+(width*.8)+'" height="'+(count*113/peak)+'" fill="#b87977"/>').join('')+
        '<polyline fill="none" stroke="currentColor" stroke-width="2" points="'+rows.map(({percentile},i)=>(50+width*(i+.5))+','+(130-113*percentile/100)).join(' ')+'"/>'+
        '<text x="50" y="150" fill="currentColor">'+first+'</text><text x="490" y="150" fill="currentColor">'+rows.at(-1)!.rating+'</text></svg>'+
        '<details class="ratings-table"><summary>View rating buckets</summary><table><thead><tr><th>Rating range</th><th>Players</th><th>Cumulative</th></tr></thead><tbody>'+
        rows.map(row=>'<tr><td>'+row.rating+'–'+(row.rating+99)+'</td><td>'+row.count.toLocaleString()+'</td><td>'+row.percentile.toFixed(1)+'%</td></tr>').join('')+
        '</tbody></table></details>')
    }catch{if(version===request)output.textContent='Distribution is unavailable. Try again.'}
  }
  form.onchange=()=>void refresh()
  await refresh()
}
const featureIcon=(icon:Parameters<typeof retroIcon>[0])=>'<span class="feature-icon">'+retroIcon(icon)+'</span>'
function workspaceHeading(title:string,description:string,piece:Kind){
  return '<header class="workspace-heading"><div><h1>'+title+'</h1><p>'+description+'</p></div><div class="workspace-crest" aria-hidden="true">'+engravedPiece(piece,'white')+'</div></header>'
}
const recordDate=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'})
const signed=(value:number)=>(value>0?'+':'')+value
const ratingTone=(delta:number)=>delta>0?'gain':delta<0?'drop':''
const poolIcons={Bullet:'bullet',Blitz:'blitz',Rapid:'clock',Daily:'daily'} as const
async function openRatingStats(node:HTMLElement){
  node.innerHTML=workspaceHeading('Rating history','Review your rating changes and replay the games behind them.','n')+
    '<form class="rating-filters"><label>Time control<select name="pool"><option>Bullet</option><option selected>Blitz</option><option>Rapid</option><option>Daily</option></select></label>'+
    '<label>Period<select name="period"><option value="7">7 days</option><option value="30">30 days</option><option value="90" selected>90 days</option><option value="365">1 year</option><option value="0">All time</option></select></label></form><div data-rating-stats></div>'
  const form=node.querySelector('form')!
  const output=node.querySelector<HTMLElement>('[data-rating-stats]')!
  let request=0
  const refresh=async()=>{
    const version=++request
    const fields=new FormData(form)
    const group=String(fields.get('pool'))
    const days=Number(fields.get('period'))
    const since=days?Date.now()-days*86400_000:0
    output.setAttribute('aria-busy','true')
    output.innerHTML='<p class="workspace-empty" role="status">Loading ratings…</p>'
    try{
      const events:RatingEvent[]=[]
      let before:string|null=null
      let current:Rating|undefined
      let baseline:{rating:Rating;recorded:number}|undefined
      do{
        const page:{rating?:Rating;baseline?:{rating:Rating;recorded:number};events:RatingEvent[];next:string|null}=await api('rating-history?pool='+group+(before?'&before='+before:''))
        if(version!==request||!node.isConnected)return
        current??=page.rating
        baseline??=page.baseline
        events.push(...page.events.filter(event=>event.time>=since))
        before=page.events.some(event=>event.time<since)?null:page.next
      }while(before)
      const count=countedGames(current)
      const established=establishedRating(current)
      const primary=established??(count?Math.round(current!.rating):'Unranked')
      const poolIcon=poolIcons[group as keyof typeof poolIcons]
      output.innerHTML='<section class="rating-summary" aria-label="Current rating">'+featureIcon(poolIcon)+'<div><span>'+group+' '+(established==null&&count?'predicted rating':'rating')+'</span><strong>'+primary+'</strong></div></section>'
      if((baseline&&baseline.recorded>=since)||(!events.length&&current&&count)){
        const prior=baseline?.rating??current!
        output.insertAdjacentHTML('beforeend','<p class="rating-note">Earlier results carried forward · '+countedGames(prior)+' games at '+Math.round(prior.rating)+'. Detailed history begins with the new rating system.</p>')
      }
      if(!events.length){
        output.insertAdjacentHTML('beforeend','<div class="workspace-empty">'+featureIcon('ratings')+'<div><strong>No rating changes in this period</strong><p>Choose a longer period or play a rated game in this time control.</p></div></div>')
        return
      }
      const ordered=events.slice().reverse()
      const values=ordered.map(event=>Math.round(event.after.rating))
      const low=Math.min(...values)-20, high=Math.max(...values)+20
      const earliest=ordered[0].time, latest=ordered.at(-1)!.time
      const point=(value:number,i:number)=>[80+(values.length===1?239:478*(latest===earliest?i/(values.length-1):(ordered[i].time-earliest)/(latest-earliest))),132-(value-low)*112/(high-low)]
      const plotted=values.map(point)
      const coordinates=plotted.map(p=>p.join(',')).join(' ')
      const guide=[high,Math.round((high+low)/2),low].map((value,i)=>{
        const y=20+i*56
        return '<line x1="75" y1="'+y+'" x2="558" y2="'+y+'"/><text x="65" y="'+y+'" dominant-baseline="central" text-anchor="end">'+ratingNumber.format(value)+'</text>'
      }).join('')
      const total=events.reduce((n,e)=>n+e.score,0)
      const net=Math.round(ordered.at(-1)!.after.rating)-Math.round(ordered[0].before.rating)
      const average=Math.round(events.reduce((total,e)=>total+e.opponent,0)/events.length)
      const wins=events.filter(e=>e.score===1).length, draws=2*(total-wins)
      const bestWin=events.filter(e=>e.score===1).sort((a,b)=>b.opponent-a.opponent)[0]
      const peak=events.reduce<RatingEvent|undefined>((best,e)=>!best||e.after.rating>best.after.rating?e:best,undefined)
      const metric=(label:string,value:number|string,tone='',detail='')=>'<div><dt>'+label+'</dt><dd class="'+tone+'">'+value+(detail?'<small>'+detail+'</small>':'')+'</dd></div>'
      const latestPoint=plotted.at(-1)!
      output.insertAdjacentHTML('beforeend','<dl class="rating-metrics">'+metric('Games',events.length)+metric('Net change',signed(net),ratingTone(net))+
        metric('Average opponent',average)+(bestWin?metric('Best win',Math.round(bestWin.opponent)):'')+(peak?metric('Peak rating',Math.round(peak.after.rating),'',recordDate.format(peak.time)):'')+'</dl>'+
        '<section class="rating-trend"><div class="workspace-section-heading"><h2>Rating trend</h2><p>'+wins+' W · '+draws+' D · '+(events.length-wins-draws)+' L</p></div>'+
        '<svg class="rating-chart" viewBox="0 0 575 146" role="img" aria-label="Rating trend. Exact ratings are listed under Recent games."><defs><linearGradient id="rating-fill" x2="0%" y2="100%"><stop stop-color="#f3bad4" stop-opacity=".36"/><stop offset="1" stop-color="#f3bad4" stop-opacity="0"/></linearGradient></defs>'+
        '<g class="rating-guides">'+guide+'</g>'+
        (values.length>1?'<polygon fill="url(#rating-fill)" points="'+plotted[0][0]+',132 '+coordinates+' '+latestPoint[0]+',132"/><polyline fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" points="'+coordinates+'"/>':'')+
        '<circle cx="'+latestPoint[0]+'" cy="'+latestPoint[1]+'" r="4.5" fill="currentColor"/></svg><div class="rating-dates"><time>'+recordDate.format(earliest)+'</time>'+
        (recordDate.format(latest)!==recordDate.format(earliest)?'<time>'+recordDate.format(latest)+'</time>':'')+'</div></section>'+
        '<section class="rating-games"><div class="workspace-section-heading"><h2>Recent games</h2><p>Select a game to replay it</p></div><div class="ratings-table"><table><thead><tr><th scope="col">Game</th><th scope="col">Result</th><th scope="col">Rating</th><th scope="col">Change</th></tr></thead><tbody>'+
        events.map(e=>{
          const result=e.score===1?'Win':e.score===0?'Loss':'Draw'
          const delta=ratingDelta(e.before,e.after)
          return '<tr><td><a href="/?game='+safe(e.id)+'" aria-label="Replay '+result.toLowerCase()+' on '+recordDate.format(e.time)+'">'+recordDate.format(e.time)+' <span aria-hidden="true">↗</span></a></td><td><span class="rating-result '+result.toLowerCase()+'">'+result+'</span></td><td>'+Math.round(e.after.rating)+'</td><td class="'+ratingTone(delta)+'">'+signed(delta)+'</td></tr>'
        }).join('')+'</tbody></table></div></section>')
    }catch{if(version===request)output.innerHTML='<p class="workspace-empty" role="status">Rating history is unavailable. Try again.</p>'}
    finally{if(version===request)output.removeAttribute('aria-busy')}
  }
  form.onchange=()=>void refresh()
  await refresh()
}
type TournamentPage={id:string;invite:string|null;view:TournamentView|null;node:HTMLElement;revision:number}
let tournamentPage:TournamentPage|undefined, tournamentBusy=false
function setTournamentView(page:TournamentPage,view:TournamentView){
  if(page!==tournamentPage||!page.node.isConnected)return
  if(JSON.stringify(page.view)===JSON.stringify(view))return
  page.view=view
  page.node.innerHTML=tournamentDetail(view,Boolean(session?.account),page.invite,clockLabel)
}
async function refreshTournament(page:TournamentPage){
  const revision=page.revision
  const view=await api<TournamentView>('tournaments/'+page.id)
  if(!tournamentBusy&&page.revision===revision)setTournamentView(page,view)
}
async function createTournament(form:HTMLFormElement){
  if(tournamentBusy)return
  const data=new FormData(form)
  const submit=form.querySelector('button')
  tournamentBusy=true
  if(submit)submit.disabled=true
  try{
    const event=await api<TournamentSummary>('tournaments',{
      title:data.get('title'),type:form.dataset.tournamentCreate,access:data.get('access'),
      seconds:Number(data.get('seconds')),increment:Number(data.get('increment')),
      capacity:Number(data.get('capacity')),rounds:Number(data.get('rounds')),
    })
    tournamentBusy=false
    if(form.isConnected)await account('tournaments',event.id)
  }catch(e){$('#tournament-status')?.replaceChildren((e as Error).message)}
  finally{tournamentBusy=false;if(submit)submit.disabled=false}
}
async function tournamentAction(el:HTMLButtonElement,confirmed=false){
  const page=tournamentPage, action=el.dataset.tournamentAction
  if(!page?.view||!action||tournamentBusy)return
  const name=el.dataset.playerName
  if(!confirmed&&(action==='remove'||action==='cancel')){
    const heading=action==='remove'?'Remove @'+name+'?':'Cancel this tournament?'
    const details=action==='remove'?'<p>The player will forfeit their game if it is still in progress.</p>':''
    modal('<h2>'+safe(heading)+'</h2>'+details+'<button type="button" class="primary" id="confirm-tournament">Confirm</button>')
    $('#confirm-tournament')!.onclick=()=>{
      $<HTMLDialogElement>('#modal')?.close()
      if(page===tournamentPage)void tournamentAction(el,true)
    }
    return
  }
  el.disabled=true
  tournamentBusy=true
  page.revision++
  try{
    if(action==='copy'){
      const url=location.origin+tournamentLink(page.id,page.view.invite)
      try{await navigator.clipboard.writeText(url);$('#tournament-status')?.replaceChildren('Invite link copied.')}
      catch{modal('<h2>Tournament invite</h2><input aria-label="Invite link" value="'+safe(url)+'" readonly>')}
    }else{
      const view=await api<TournamentView>('tournaments/'+page.id,{action,invite:page.invite??page.view.invite,name})
      setTournamentView(page,view)
    }
  }catch(e){$('#tournament-status')?.replaceChildren((e as Error).message)}
  finally{tournamentBusy=false;el.disabled=false}
}
root.addEventListener('click',event=>{
  const el=(event.target as Element).closest<HTMLButtonElement>('[data-tournament-action]')
  if(el)void tournamentAction(el)
})
setInterval(()=>{
  const page=tournamentPage
  if(!page?.id||!page.node.isConnected||document.hidden||tournamentBusy||
    page.view?.tournament.status==='finished'||page.view?.tournament.status==='cancelled')return
  void refreshTournament(page).catch(()=>{})
},4000)

async function account(which:string,eventId='',invite:string|null=null){
  const user=await login()
  if(!user.account&&['profile','friends','admin','stats'].includes(which)){
    if(!$('#modal'))render()
    signIn()
    return
  }
  parkGame();void cancel();mode='account';accountTab=which;myProfile=null;lastFriends='';render();window.scrollTo(0,0)
  const node=$('#account')!
  history.replaceState({},'', ['profile','friends','admin','stats','watch','leaders','distribution'].includes(which)?'/#'+which:'/')
  if(which==='tournaments'){
    tournamentPage={id:eventId,invite,view:null,node,revision:0}
    node.classList.add('tournament-workspace')
    history.replaceState({},'',eventId?tournamentLink(eventId,invite??undefined):'/#tournaments')
    if(eventId)await refreshTournament(tournamentPage)
    else{
      const listing=await api<{canOfficial:boolean;tournaments:TournamentSummary[]}>('tournaments')
      if(node.isConnected)node.innerHTML=tournamentIndex(listing.tournaments,user.account,listing.canOfficial,clockLabel)
    }
  }else if(which==='watch'){
    const [games,recent]=await Promise.all([
      api<{id:string;white:string;black:string;control:Control;rated:boolean}[]>('watch'),
      user.account?api<ProfilePage>('profile').then(profile=>profile.history.slice(0,3)).catch(()=>[]):[],
    ])
    if(node.isConnected)node.innerHTML=workspaceHeading('Watch','Follow live matches or revisit one of your completed games.','r')+
      '<section class="watch-section"><div class="workspace-section-heading"><h2>'+featureIcon('watch')+' Live games</h2><span class="watch-status'+(games.length?' live':'')+'">'+games.length+' in progress</span></div>'+
      (games.length?'<ul class="watch-list">'+games.map(g=>'<li><a href="/?game='+safe(g.id)+'"><span class="watch-match"><span class="watch-seat">'+engravedPiece('k','white')+safe(g.white)+'</span><span class="watch-versus">vs</span><span class="watch-seat">'+engravedPiece('k','black')+safe(g.black)+'</span></span><span class="watch-meta"><small>'+clockLabel(g.control)+(g.rated?' · Rated':' · Casual')+'</small>'+featureIcon('play')+'</span></a></li>').join('')+'</ul>':'<div class="workspace-empty"><p>No public games are in progress.</p>'+button('watch','Check again')+'</div>')+'</section>'+
      '<section class="watch-section"><div class="workspace-section-heading"><h2>'+featureIcon('openings')+' Your replays</h2></div>'+
      (recent.length?'<ul class="watch-list replay-list">'+recent.map(game=>'<li><a href="/?game='+safe(game.id)+'"><span>'+safe(game.pool)+' · '+safe(game.result)+
        (game.delta===undefined?'':' <small class="'+ratingTone(game.delta)+'">'+signed(game.delta)+'</small>')+'</span><span class="watch-meta"><small>Replay</small>'+featureIcon('play')+'</span></a></li>').join('')+'</ul>':'')+
      '<div class="watch-archive"><p>Open a completed game from your profile to review moves and dice rolls.</p>'+
      (user.account?'<a class="workspace-action" href="/#profile" data-do="profile">Game history ↗</a>':button('sign-in','Sign in to see your games'))+'</div></section>'
  }else if(which==='distribution'){
    await openDistribution(node)
  }else if(which==='stats'){
    await openRatingStats(node)
  }else if(which==='leaders'){
    await showLeaderboard(node,user.account,false)
  }else if(which==='friends'){
    const list=await api<FriendList>('friends')
    if(node.isConnected){lastFriends=JSON.stringify(list);node.innerHTML=friendsView(list)}
  }else if(which==='admin'){
    node.innerHTML='<h1>Admin · Users</h1>'
    if(!user.admin){
      node.insertAdjacentHTML('beforeend','<p>Administrator access is required.</p>')
      return
    }
    node.insertAdjacentHTML('afterbegin','<nav class="social-nav" aria-label="Account"><a href="/#profile" data-do="profile">Profile</a><a href="/#admin" aria-current="page">Users</a></nav>')
    node.insertAdjacentHTML('beforeend','<section id="signup-chart" aria-label="Daily signups"></section><form id="admin-search" class="friend-search"><label for="admin-query">Find by username</label><div><input id="admin-query" name="query" type="search" autocomplete="off" maxlength="39" placeholder="Username starts with"><button class="primary">Search</button></div><label>Sort players <select id="admin-sort"><option value="asc">Player ID: lowest first</option><option value="desc">Player ID: highest first</option><option value="name">Username: A to Z</option></select></label></form><p id="admin-status" role="status"></p><ul id="admin-players" class="admin-users" aria-label="Players"></ul><button id="admin-more" data-do="admin-more" hidden>Load more users</button>')
    const options=(preferred:string)=>scientistBots.filter(bot=>bot.elo<=maxScientistElo).map(bot=>
      '<option value="'+bot.id+'" '+(bot.id===preferred?'selected':'')+'>'+safe(bot.name)+' · '+bot.elo+' Elo</option>'
    ).join('')
    node.insertAdjacentHTML('beforeend','<section class="admin-exhibition"><h2>Bot vs Bot</h2><form id="admin-bot-game"><div class="bot-lab-options"><label>White <select name="white">'+options('einstein')+'</select></label>'+
      '<label>Black <select name="black">'+options('newton')+'</select></label><label>Clock <select name="clock">'+
      practiceClocks.map((control,i)=>'<option value="'+i+'" '+(i===3?'selected':'')+'>'+clockLabel(control)+'</option>').join('')+
      '</select></label></div><button class="primary">Watch match</button><p role="status" id="exhibition-status"></p></form></section>')
    await loadAdminUsers(node)
  }else{
    const profile=await api<ProfilePage>('profile')
    if(node.isConnected){
      myProfile=profile
      node.innerHTML=profileView(profile,user.emailReady&&!user.emailLinked,user.admin,user.emailReady&&user.emailLinked)
    }
  }
}
async function showLeaderboard(node:HTMLElement,signedIn:boolean,friendsOnly:boolean,focusToggle=false){
  const toggle=(friends:boolean,label:string)=>'<button type="button" data-do="'+(friends?'leaders-friends':'leaders-all')+'" aria-pressed="'+(friends===friendsOnly)+'">'+label+'</button>'
  node.innerHTML=workspaceHeading('Ratings',friendsOnly?'Compare your ratings with accepted friends.':'Top 50 by time control. Real players appear first.','q')+
    '<div class="workspace-actions"><div class="leaderboard-scope" role="group" aria-label="Leaderboard scope">'+toggle(false,'All players')+toggle(true,'Friends only')+'</div>'+
    button('distribution','Rating distribution')+button('stats','My rating history')+'</div><div class="leaderboard-grid"></div>'
  if(focusToggle)node.querySelector<HTMLElement>('.leaderboard-scope [aria-pressed=true]')?.focus({preventScroll:true})
  const grid=node.querySelector('.leaderboard-grid')!
  if(friendsOnly&&!signedIn){
    grid.innerHTML='<p>Sign in to see how you rank among your friends. '+button('sign-in','Sign in')+'</p>'
    return
  }
  grid.innerHTML='<p role="status">Loading ratings…</p>'
  try{
    const records=await api<Record<string,LeaderboardEntry[]>>(friendsOnly?'leaders?scope=friends':'leaders')
    if(!grid.isConnected)return
    grid.innerHTML=Object.entries(records).map(([group,rows])=>'<section class="leaderboard-card"><h2>'+
      featureIcon(poolIcons[group as keyof typeof poolIcons]??'ratings')+safe(group)+'</h2>'+
      (rows.length?'<ol>'+rows.map(p=>'<li><span>'+safe(p.name)+(p.bot?' <small>Simulated</small>':p.self?' <small>You</small>':'')+
        '</span><strong>'+p.rating+'</strong></li>').join('')+'</ol>':'<p>No established ratings yet.</p>')+'</section>').join('')
  }catch(e){
    grid.textContent=(e as Error).message
  }
}
const signUpMethods={passkey:'Passkey',email:'Email',github:'GitHub'}
const signUpDate=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'})
const adminDirectories=new WeakMap<HTMLElement,AdminUsers>()
function showAdminUsers(node:HTMLElement,limit=28){
  const directory=adminDirectories.get(node)
  if(!directory)return
  const query=(node.querySelector<HTMLInputElement>('#admin-query')?.value??'').trim().toLowerCase()
  const order=node.querySelector('#admin-search')!.querySelector('select')!.value
  const users=directory.users.filter(p=>p.handle.startsWith(query)).sort((a,b)=>{
    if(order!=='name'){
      if(a.playerNumber===undefined&&b.playerNumber!==undefined)return 1
      if(b.playerNumber===undefined&&a.playerNumber!==undefined)return -1
      const difference=(a.playerNumber??0)-(b.playerNumber??0)
      if(difference)return order==='desc'?-difference:difference
    }
    return a.handle.localeCompare(b.handle)
  })
  const row=(user:AdminUsers['users'][number])=>{
      const date=user.createdAt===undefined?'Signup date unavailable':signUpDate.format(user.createdAt)
      return '<li><div><b>@'+safe(user.handle)+'</b>'+(user.admin?' <small>Admin</small>':'')+(user.playerNumber===undefined?'':'<small class="profile-number">#'+user.playerNumber+'</small>')+(user.displayName?'<small>'+safe(user.displayName)+'</small>':'')+(user.country?'<small>'+flag(user.country)+'</small>':'')+'</div>'+
        '<div>'+signUpMethods[user.registeredWith]+(user.registeredWith!=='email'&&user.emailLinked?' · Email linked':'')+'<small>'+safe(date)+'</small></div>'+
        '<div><b>'+user.gamesPlayed.toLocaleString()+(user.totalIsMinimum?'+':'')+'</b> online games<small>'+user.ratedGames.toLocaleString()+' rated</small></div></li>'
    }
  node.querySelector('#admin-players')!.innerHTML=users.slice(0,limit).map(row).join('')
  node.querySelector<HTMLButtonElement>('#admin-more')!.hidden=limit>=users.length
  node.querySelector('#admin-status')!.textContent=Math.min(limit,users.length)+' of '+users.length+' players shown'
}
function signupChart(users:AdminUsers['users'],period=30){
  const counts=new Map<string,number>()
  for(const user of users){
    if(user.createdAt===undefined)continue
    const day=new Date(user.createdAt).toISOString().slice(0,10)
    counts.set(day,(counts.get(day)??0)+1)
  }
  const today=Date.now()
  const days=Array.from({length:period},(_,i)=>{
    const day=new Date(today-(period-1-i)*86400000).toISOString().slice(0,10)
    return {day,count:counts.get(day)??0}
  })
  const peak=Math.max(...days.map(d=>d.count))
  // Whole-number steps of 1, 2 or 5 times a power of ten, with at most five intervals.
  const power=10**Math.max(0,Math.floor(Math.log10(Math.max(1,peak/5))))
  const step=[1,2,5,10].map(n=>n*power).find(n=>peak/n<=5)!
  const top=Math.max(step,Math.ceil(peak/step)*step)
  const ticks=Array.from({length:top/step+1},(_,i)=>i*step)
  return '<h2>Signups per day</h2><label>Period <select id="signup-period">'+[7,30,90].map(n=>'<option value="'+n+'" '+(period===n?'selected':'')+'>Last '+n+' days</option>').join('')+'</select></label><p>Current accounts with a known signup date · UTC</p>'+
    '<div class="signup-plot"><div class="signup-scale" aria-hidden="true" style="width:'+top.toLocaleString().length+'ch">'+ticks.map(n=>'<span style="bottom:'+100*n/top+'%">'+n.toLocaleString()+'</span>').join('')+'</div>'+
    '<figure class="signup-bars" aria-label="Daily signup counts">'+ticks.slice(1).map(n=>'<span class="signup-line" aria-hidden="true" style="bottom:'+100*n/top+'%"></span>').join('')+days.map(({day,count})=>'<div role="img" aria-label="'+day+': '+count+'" title="'+day+': '+count+'"><i style="height:'+100*count/top+'%"></i></div>').join('')+'</figure>'+
    '<div class="signup-axis"><span>'+days[0].day+'</span><span>Peak: '+peak+'</span><span>'+days[period-1].day+'</span></div></div>'+
    '<details><summary>Daily counts</summary><table><thead><tr><th>Date (UTC)</th><th>Signups</th></tr></thead><tbody>'+days.slice().reverse().map(d=>'<tr><td>'+d.day+'</td><td>'+d.count+'</td></tr>').join('')+'</tbody></table></details>'
}
async function loadAdminUsers(node:HTMLElement){
  const notice=node.querySelector<HTMLElement>('#admin-status')!
  notice.textContent='Loading users…'
  try{
    const directory:AdminUsers={users:[]}
    let after=''
    do{
      const page=await api<AdminUsers>('admin/users?after='+encodeURIComponent(after))
      if(!node.isConnected)return
      directory.users.push(...page.users)
      after=page.next??''
    }while(after)
    adminDirectories.set(node,directory)
    node.querySelector('#signup-chart')!.innerHTML=signupChart(directory.users)
    showAdminUsers(node)
  }catch(e){notice.textContent=(e as Error).message}
}
async function preparePhoto(file:File){
  if(file.size>16_000_000||!['image/jpeg','image/png','image/webp'].includes(file.type))
    throw Error('Choose a JPG, PNG, or WebP smaller than 16 MB.')
  const url=URL.createObjectURL(file)
  try{
    const image=new Image()
    image.src=url
    await image.decode().catch(()=>{throw Error('That picture could not be opened.')})
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=avatarSize
    const context=canvas.getContext('2d')!
    const width=image.naturalWidth,height=image.naturalHeight,size=Math.min(width,height)
    context.fillStyle='#2d212a'
    context.fillRect(0,0,avatarSize,avatarSize)
    context.drawImage(image,(width-size)/2,(height-size)/2,size,size,0,0,avatarSize,avatarSize)
    return canvas.toDataURL('image/jpeg',.78).split(',')[1]
  }finally{URL.revokeObjectURL(url)}
}
async function saveProfile(form:HTMLFormElement){
  const submit=form.querySelector('button')!
  const message=form.querySelector('#profile-edit-status')!
  if(submit.disabled)return
  submit.disabled=true;message.textContent='Saving…'
  try{
    const fields=new FormData(form)
    const file=fields.get('photo')
    const edit:ProfileEdit={displayName:String(fields.get('displayName')??''),country:String(fields.get('country')??''),bio:String(fields.get('bio')??'')}
    if(file instanceof File&&file.size){
      edit.photo=await preparePhoto(file)
      if(!edit.photo||edit.photo.length>Math.ceil(maxAvatarBytes/3)*4)throw Error('Choose a smaller profile picture.')
    }else if(fields.has('removePhoto'))edit.photo=null
    const saved=await api<ProfilePage>('profile',edit)
    if(!form.isConnected)return
    $<HTMLDialogElement>('#modal')?.close()
    if(mode==='account'&&accountTab==='profile'){
      myProfile=saved
      $('#account')!.innerHTML=profileView(saved,Boolean(session?.emailReady&&!session.emailLinked),session?.admin,Boolean(session?.emailReady&&session.emailLinked))+'<p role="status">Profile saved.</p>'
    }
  }catch(e){message.textContent=(e as Error).message}
  finally{submit.disabled=false}
}
async function refreshFriends(){
  const node=$('#friend-groups')
  if(!node)return
  const version=++friendsVersion
  const list=await api<FriendList>('friends')
  const serialized=JSON.stringify(list)
  if(node.isConnected&&version===friendsVersion&&serialized!==lastFriends){
    lastFriends=serialized
    const focused=document.activeElement as HTMLElement|null
    const handle=node.contains(focused)?focused?.dataset.handle:undefined
    const action=focused?.dataset.friendAction
    node.innerHTML=friendsGroups(list)
    if(handle&&action)node.querySelector<HTMLElement>('[data-handle="'+handle+'"][data-friend-action="'+action+'"]')?.focus({preventScroll:true})
  }
}
setInterval(()=>{if(mode==='account'&&accountTab==='friends'&&!document.hidden)void refreshFriends().catch(()=>{})},15_000)
async function findPlayers(form:HTMLFormElement){
  const query=playerQuery(String(new FormData(form).get('query')??''))
  const node=$('#people-results')
  const message=$('#friends-status')
  const submit=form.querySelector('button')!
  if(!node||!message||submit.disabled)return
  if(!validHandle(query)&&!validPlayerNumber(query)){message.textContent='Enter a username or an ID like #12.';return}
  submit.disabled=true;message.textContent='Searching…'
  try{
    const cards=await api<PlayerCard[]>('players?q='+encodeURIComponent(query))
    if(node.isConnected){node.innerHTML=playerResults(cards);message.textContent=''}
  }catch(e){message.textContent=(e as Error).message}
  finally{submit.disabled=false}
}
async function openPlayer(handle:string){
  showPlayer(await api<PlayerCard>('player/'+encodeURIComponent(handle)))
}
function showPlayer(card:PlayerCard){
  modal(playerDialog(card),'player')
  $('#modal')?.setAttribute('aria-labelledby','player-title')
}
async function playAFriend(){
  const user=await login()
  const control=presets[choice]
  if(!user.account){
    modal('<h2>Play a friend</h2><p>Sign in to invite someone from your friends list.</p><div class="tools">'+
      button('sign-in','Sign in','primary')+button('friend-link','Create invite link')+'</div>','friend-invite')
    return
  }
  modal('<h2>Play a friend</h2><p id="friend-list-loading" role="status">Loading your friends…</p>','friend-invite')
  const node=$('#friend-list-loading')
  try{
    const {friends}=await api<FriendList>('friends')
    if(!node?.isConnected||!$<HTMLDialogElement>('#modal')?.open)return
    modal('<h2>'+retroIcon('friends')+' Play a friend</h2><p>Casual · '+safe(control.seconds?clockLabel(control):'Untimed')+'</p>'+
      friendInviteList(friends)+'<div class="tools">'+button('friend-link','Create invite link','link')+'</div><p id="friend-invite-status" role="status"></p>','friend-invite')
  }catch(error){if(node)node.textContent=(error as Error).message}
}
async function openFriendRoom(handle?:string){
  await login()
  if(queue)await cancel()
  const control=withBishops(presets[choice],bishopRules)
  const result=handle?await api<{id:string}>('game-invites',{...control,handle}):await api<{id:string}>('rooms',control)
  await online(result.id)
  if(handle)tell('Invite sent to @'+handle+'. Waiting for them to join.')
}
async function acceptGameInvite(room:string){
  if(queue)await cancel()
  await api('room/'+room+'/join',{})
  gameInvites=gameInvites.filter(invite=>invite.id!==room)
  await online(room)
}
async function friendAction(button:HTMLButtonElement){
  const handle=button.dataset.handle
  const action=button.dataset.friendAction as FriendAction
  const inDialog=Boolean(button.closest('dialog'))
  const selector=inDialog?'#player-action-status':'#friends-status'
  if(!handle||button.disabled)return
  button.disabled=true
  try{
    await api('friends',{handle,action})
    if(inDialog&&button.isConnected)await openPlayer(handle)
    if(mode==='account'&&(accountTab==='friends'||accountTab==='profile')){
      if(accountTab==='friends')await refreshFriends()
      const form=$<HTMLFormElement>('#friend-search')
      if(form&&$('#people-results')?.childElementCount)await findPlayers(form)
    }
    const messages={add:'Friend request sent.',accept:'Friend added.',decline:'Request declined.',cancel:'Request cancelled.',remove:'Friend removed.'}
    $(selector)?.replaceChildren(messages[action])
  }catch(e){$(selector)?.replaceChildren((e as Error).message)}
  finally{button.disabled=false}
}
async function handle(action:string){
  switch(action){
    case 'home':goHome();return
    case 'resume-game':await resumeGame();return
    case 'live-tab':playTab='live';history.replaceState({},'','/');render();return
    case 'daily-tab':await openDaily();return
    case 'daily-find':await dailyAction('find');return
    case 'daily-invite':await dailyAction('invite');return
    case 'daily-cancel':await dailyAction('cancel');return
    case 'rules':modal('<h2>How to play</h2>'+(mode==='home'||mode==='account'||!m?rulesText(undefined,bishopRules):rulesText(m.game.rulesVersion,m.game.bishops))+button('learn','Learn With a Bot','primary'));return
    case 'about':modal('<h2>About Remorse Chess</h2><p>The board uses engraved chess pieces and original pixel sprites. Game sounds are synthesized.</p><p><a href="/privacy/">Privacy policy</a> · <a href="/support/">Support</a> · <a href="https://github.com/LukasJT/remorsechess">Source code</a></p>');return
    case 'settings':await login();settings();void updateLeaderboardVisibility();return
    case 'dismiss-outage':
      outageNoticeDismissed=true
      remember(outageNoticeKey,true)
      $('.outage-notice')?.remove()
      $('.home-notices .art-disclaimer')?.focus({preventScroll:true})
      return
    case 'art-disclaimer':artDisclaimer();return
    case 'quiet':prefs={...prefs,volume:0,blood:'off',shake:false,flash:false,motion:true};savePrefs();render();return
    case 'more':if(!queue)clocksDialog();return
    case 'quick-clock':if(!queue){flexible=!flexible;render();$('[data-do="quick-clock"]')?.focus({preventScroll:true})}return
    case 'leaders-all':case 'leaders-friends':{
      const node=$('#account')
      if(node&&accountTab==='leaders')await showLeaderboard(node,Boolean(session?.account),action==='leaders-friends',true)
      return
    }
    case 'distribution':case 'stats':case 'watch':case 'leaders':case 'profile':case 'friends':case 'admin':await account(action);return
    case 'admin-more':{
      const node=$('#account')
      if(node)showAdminUsers(node,($('#admin-players')?.childElementCount??0)+28)
      return
    }
    case 'edit-profile':if(myProfile)modal(profileEditor(myProfile),'profile-edit');return
    case 'delete-account':if(myProfile)confirmAccountDeletion();return
    case 'check-deletion':{
      const receipt=new URLSearchParams(location.hash.slice(1)).get('account-deletion')
      if(receipt&&/^[a-f0-9]{32}$/.test(receipt))await accountDeletionReceipt(receipt)
      return
    }
    case 'private-profile':modal('<h2>This profile is private.</h2>');return
    case 'opponent-profile':if(id)showPlayer(await api<PlayerCard>('room/'+id+'/player'));return
    case 'logout':await api('auth/logout',{});reloadForAccount('/');return
    case 'accounts':await showAccounts();return
    case 'account-add':await changeAccount('add');return
    case 'account-cancel':await changeAccount('cancel');return
    case 'local':local(action,withBishops(presets[choice],bishopRules));return
    case 'learn':local('bot',withBishops({seconds:0,increment:0},bishopRules),false,undefined,undefined,true);return
    case 'start-match':$('#play')?.scrollIntoView({behavior:prefs.motion?'auto':'smooth'});return
    case 'bot':openBotPicker();return
    case 'tournaments':await account('tournaments');return
    case 'chat-request':case 'chat-accept':case 'chat-decline':case 'chat-close':await sendChat(action.slice(5));return
    case 'sign-in':signIn();return
    case 'email-sign-in':emailDialog('sign-in');return
    case 'email-signup':emailDialog('signup');return
    case 'email-reset':emailDialog('reset');return
    case 'email-confirm':await finishEmail();return
    case 'link-email':linkEmail();return
    case 'passkey-login':await passkey('login');return
    case 'passkey-signup':passkeySignup();return
    case 'restart':local(mode,m?.control,quickBot,mode==='bot'?practicePuzzle:undefined,playingScientist,mode==='bot'&&coaching);return
    case 'result':showResult();return
    case 'review-result':
      review=Math.max(0,(m?.log.length??1)-1);selected=null;absolve=false;tab='Moves';render();return
    case 'queue':await search();return
    case 'game-details':$('#match-details')?.scrollIntoView({block:'start'});return
    case 'game-chat':$('#game-chat')?.scrollIntoView({block:'start'});$('#game-chat-title')?.focus({preventScroll:true});return
    case 'game-board':$('.game-board-area')?.scrollIntoView({block:'start'});return
    case 'queue-again':goHome();rated=true;await search();return
    case 'cancel':await cancel();return
    case 'friend':await playAFriend();return
    case 'friend-link':await openFriendRoom();return
    case 'conduct':
      modal('<h2>Report or block your opponent</h2><form id="report"><label>Reason <select name="reason"><option value="cheating">Suspected cheating</option><option value="harassment">Harassment</option><option value="stalling">Stalling</option><option value="other">Other</option></select></label> <button class="primary">Send report</button></form><p></p>'+button('block','Block in matchmaking'))
      return
    case 'block':
      await api('room/'+id+'/block',{})
      $<HTMLDialogElement>('#modal')?.close()
      tell('This account will no longer appear in your matchmaking.')
      return
    case 'rematch':{
      const result=await api<{id:string}>('room/'+id+'/rematch',{})
      await online(result.id)
      tell('Copy the game link and send it to your opponent.')
      return
    }
    case 'names':modal('<h2>Local player names</h2><form id="names"><div class="settings"><label>White <input name="white" maxlength="30" value="'+safe(names.white)+'"></label><label>Black <input name="black" maxlength="30" value="'+safe(names.black)+'"></label></div><button class="primary">Save names</button></form>');return
    case 'join':{if(info?.control.days&&!session?.account){signIn();return}const room=id;const data=await api<Snapshot>('room/'+room+'/join',{});if(id===room){flipped=data.seat==='black';apply(data)}return}
    case 'share':{
      const link=location.origin+'/?game='+id
      if(navigator.clipboard){await navigator.clipboard.writeText(link);tell('Game link copied.')}
      else modal('<h2>Share game</h2><input aria-label="Game link" readonly value="'+safe(link)+'">')
      return
    }
    case 'flip':flipped=!flipped;break
    case 'absolve':absolve=!absolve;status=absolve?'Tap a green circle to absolve that piece.':'';break
    case 'resign':modal('<h2>Resign this game?</h2><button class="primary" id="confirm">Resign</button>');$('#confirm')!.onclick=()=>{$<HTMLDialogElement>('#modal')?.close();void send({type:'resign'})};return
    case 'end':case 'offer':case 'accept':case 'decline':await send({type:action});return
    case 'undo':if(m&&past.length){clearTimeout(resultTimer);future.push(m);m={...past.pop()!,start:Date.now()};review=null;selected=null}break
    case 'redo':if(m&&future.length){past.push(m);const next=future.pop()!;m={...next,start:next.game.result?0:Date.now()};review=null;selected=null}break
    case 'first':review=0;selected=null;break
    case 'prev':review=Math.max(0,(review??m!.log.length)-1);selected=null;break
    case 'next':review=Math.min(m!.log.length,(review??m!.log.length)+1);selected=null;break
    case 'live':review=null;selected=null;break
    case 'export':{
      const data=JSON.stringify({format:'remorse-chess-v1',initial:seed,control:m?.control,events:m?.log},null,2)
      const href=URL.createObjectURL(new Blob([data],{type:'application/json'})), a=document.createElement('a')
      a.href=href;a.download='remorse-'+(id||Date.now())+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);return
    }
  }
  render()
}
function unlockAudio(){
  if(prefs.volume&&typeof AudioContext!=='undefined'){audio??=new AudioContext();void audio.resume().catch(()=>{})}
}
root.addEventListener('change',event=>{
  const field=event.target
  if(!(field instanceof HTMLSelectElement)||field.form?.id!=='bot-form')return
  if(field.name==='clock')pickerClock=Number(field.value)
  if(field.name==='color'){
    pickerColor=field.value as typeof pickerColor
    render()
    document.querySelector<HTMLElement>('#bot-form [name=color]')?.focus()
  }
})
root.addEventListener('input',event=>{
  const field=event.target
  if(field instanceof HTMLInputElement&&field.form?.id==='bot-form'&&['level','exact-level'].includes(field.name)&&field.validity.valid){
    pickerElo=field.valueAsNumber
    const other=field.form.querySelector<HTMLInputElement>('[name="'+(field.name==='level'?'exact-level':'level')+'"]')!
    other.value=String(pickerElo)
    $('.scientist-selection p')!.textContent=pickerElo+' target Elo'
    $('[data-bot-comparison]')!.textContent=''
    $('[data-bot-observed]')!.textContent=''
  }
  if(field instanceof HTMLElement&&field.closest('#bot-rating-comparison')){
    $('[data-bot-comparison]')!.textContent=''
    $('[data-bot-observed]')!.textContent=''
  }
})
root.addEventListener('click',event=>{
  const tile=(event.target as Element).closest<HTMLButtonElement>('[data-scientist]')
  if(!tile||tile.disabled)return
  const id=tile.dataset.scientist
  pickedScientist=scientistBots.find(bot=>bot.id===id&&bot.elo<=maxScientistElo)
  render()
  if(pickedScientist)root.querySelector<HTMLElement>('[data-scientist="'+id+'"]')?.focus({preventScroll:true})
  else root.querySelector<HTMLElement>('#bot-form [name=level]')?.focus()
})
root.addEventListener('click',event=>{
  const el=(event.target as HTMLElement).closest<HTMLElement>('[data-do],[data-square],[data-control],[data-days],[data-tab],[data-promotion],[data-player],[data-friend-action],[data-account-action],[data-invite-friend],[data-join-invite]')
  if(!el)return
  if(el.dataset.do==='site-menu'){
    setSiteMenu(el.getAttribute('aria-expanded')!=='true')
    return
  }
  if(el.closest('#site-nav')&&root.classList.contains('site-menu-open')){
    setSiteMenu(false)
    $('#site-menu')?.focus()
  }
  if(el instanceof HTMLAnchorElement&&(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey))return
  unlockAudio()
  if(el.dataset.friendAction){void friendAction(el as HTMLButtonElement);return}
  if(el instanceof HTMLButtonElement&&el.dataset.inviteFriend){
    const buttons=$('#modal')?.querySelectorAll<HTMLButtonElement>('[data-invite-friend], [data-do="friend-link"]')
    buttons?.forEach(button=>{button.disabled=true})
    void openFriendRoom(el.dataset.inviteFriend).catch(e=>{
      $('#friend-invite-status')?.replaceChildren(e.message)
      buttons?.forEach(button=>{button.disabled=false})
    })
    return
  }
  if(el instanceof HTMLButtonElement&&el.dataset.joinInvite){
    el.disabled=true
    void acceptGameInvite(el.dataset.joinInvite).catch(e=>{el.disabled=false;tell(e.message);void refreshGameInvites()})
    return
  }
  if(el.dataset.accountAction==='switch'||el.dataset.accountAction==='remove'){
    void changeAccount(el.dataset.accountAction,el.dataset.savedAccount);return
  }
  if(el.dataset.player){void openPlayer(el.dataset.player).catch(e=>modal('<h2>Player profile</h2><p>'+safe(e.message)+'</p>'));return}
  if(el.dataset.do){event.preventDefault();void handle(el.dataset.do).catch(e=>{tell(e.message);if(!$('#status'))modal('<h2>Something went wrong</h2><p>'+safe(e.message)+'</p>')})}
  else if(el.dataset.square!==undefined){focus=Number(el.dataset.square);square(focus)}
  else if(el.dataset.control!==undefined){if(!queue){choice=Number(el.dataset.control);flexible=false;render()}}
  else if(el.dataset.days!==undefined){if(!dailyBusy){dailyChoice=Number(el.dataset.days);render()}}
  else if(el.dataset.tab){tab=el.dataset.tab;render()}
  else if(el.dataset.promotion!==undefined){$<HTMLDialogElement>('#modal')?.close();confirmAction(promotion[Number(el.dataset.promotion)])}
})
root.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&root.classList.contains('site-menu-open')){
    setSiteMenu(false)
    $('#site-menu')?.focus()
  }
})
root.addEventListener('change',event=>{
  const el=event.target as HTMLInputElement|HTMLSelectElement
  if(el.id==='signup-period'){
    const node=$('#account')!,directory=adminDirectories.get(node)
    if(directory){
      node.querySelector('#signup-chart')!.innerHTML=signupChart(directory.users,Number(el.value))
      $('#signup-period')?.focus()
    }
    return
  }
  if(el.id==='admin-sort'){showAdminUsers($('#account')!);return}
  if(el.name==='bishop-rules'){
    if(queue||dailyBusy)return
    bishopRules=bishopModes.find(value=>value===el.value)
    remember('remorse-bishop-rules',bishopRules??null)
    render()
    $<HTMLInputElement>('[name=bishop-rules]:checked')?.focus({preventScroll:true})
    return
  }
  if(el.id==='rated'){rated=(el as HTMLInputElement).checked;render();$('#rated')?.focus({preventScroll:true});return}
  if(el.id==='leaderboard-visibility'&&el instanceof HTMLInputElement){void updateLeaderboardVisibility(el.checked);return}
  const key=el.dataset.pref
  if(!key)return
  prefs={...prefs,[key]:el instanceof HTMLInputElement&&el.type==='checkbox'?el.checked:key==='volume'?Number(el.value):el.value};savePrefs();render()
})
root.addEventListener('submit',event=>{
  const form=event.target as HTMLFormElement
  if(form.dataset.tournamentCreate){event.preventDefault();void createTournament(form);return}
  if(form.id==='game-chat-form'){
    event.preventDefault()
    void sendChat('message',new FormData(form).get('phrase'))
    return
  }
  if(form.id==='profile-edit'){event.preventDefault();void saveProfile(form);return}
  if(form.id==='delete-account'){event.preventDefault();void deleteAccount(form);return}
  if(form.id==='friend-search'){event.preventDefault();void findPlayers(form);return}
  if(form.id==='admin-search'){
    event.preventDefault()
    showAdminUsers($('#account')!)
    return
  }
  if(form.id==='email-start'){
    event.preventDefault()
    void sendEmailLink(form)
    return
  }
  if(form.id==='password-login'){
    event.preventDefault()
    void passwordSignIn(form)
    return
  }
  if(form.id==='email-finish'){
    event.preventDefault()
    const data=new FormData(form)
    const name=data.get('handle')
    void finishEmail(typeof name==='string'?name:undefined,String(data.get('password')??''))
    return
  }
  if(form.id==='passkey-register'){
    event.preventDefault()
    void passkey('register',String(new FormData(form).get('handle')??''))
    return
  }
  if(form.id==='admin-bot-game'){
    event.preventDefault()
    if(!session?.admin)return
    if(canResume()){$('#exhibition-status')!.textContent='Finish your current game before starting an exhibition.';return}
    const data=new FormData(form)
    const white=scientistBots.find(bot=>bot.id===data.get('white')&&bot.elo<=maxScientistElo)
    const black=scientistBots.find(bot=>bot.id===data.get('black')&&bot.elo<=maxScientistElo)
    const control=practiceClocks[Number(data.get('clock'))]
    if(!white||!black||!control)return
    exhibition={white,black}
    local('bot-exhibition',control)
    return
  }
  if(form.id==='bot-rating-comparison'){event.preventDefault();void compareBotRatings(form);return}
  if(form.id==='bot-form'){
    event.preventDefault()
    const data=new FormData(form)
    const clock=practiceClocks[Number(data.get('clock'))]
    if(!clock)return
    const control=withBishops(clock,bishopRules)
    selectedBotElo=pickedScientist?.elo??pickerElo
    difficulty=practiceDifficulty(selectedBotElo,()=>0,control.bishops)??'rookie'
    const color=data.get('color')
    human=color==='random'?(Math.random()<.5?'white':'black'):color==='black'?'black':'white'
    practiceRating=null
    local('bot',control,false,undefined,pickedScientist)
    if(session?.account&&control.seconds){
      void api<ProfilePage>('profile').then(profile=>{
        if(mode==='bot'&&!quickBot&&m?.control===control){
          practiceRating=establishedRating(profile.ratings[pool(control.seconds,control.increment)])
          const label=$('[data-practice-rating]')
          if(label){label.textContent='('+ (practiceRating??'?') +')';label.setAttribute('title',practiceRating==null?'No established rating':pool(control.seconds,control.increment)+' rating')}
        }
      }).catch(()=>{})
    }
    return
  }
  if(form.id==='report'){
    event.preventDefault()
    const reason=new FormData(form).get('reason')
    void api('room/'+id+'/report',{reason}).then(()=>{$<HTMLDialogElement>('#modal')?.close();tell('Report submitted.')}).catch(e=>modal('<h2>Report unavailable</h2><p>'+safe(e.message)+'</p>'))
    return
  }
  if(form.id==='names'){
    event.preventDefault()
    const input=new FormData(form)
    names={white:String(input.get('white')).trim()||'White',black:String(input.get('black')).trim()||'Black'}
    render()
    return
  }
  if(form.id!=='custom')return
  event.preventDefault()
  const data=new FormData(form),seconds=Number(data.get('minutes'))*60+Number(data.get('seconds')),increment=Number(data.get('increment'))
  if(seconds>21600||(!seconds&&increment)){form.reportValidity();return}
  presets.push({seconds,increment});choice=presets.length-1;flexible=false;status='Custom clock selected · '+clockLabel(presets[choice]);render()
})
root.addEventListener('keydown',event=>{
  const el=event.target as HTMLElement
  if(el.dataset.square===undefined)return
  const order=flipped?grid.slice().reverse():grid, i=order.indexOf(Number(el.dataset.square))
  const delta=({ArrowUp:-8,ArrowDown:8,ArrowLeft:-1,ArrowRight:1} as Record<string,number>)[event.key]
  if(!delta)return
  event.preventDefault()
  if((delta===1&&i%8===7)||(delta===-1&&i%8===0)||order[i+delta]===undefined)return
  el.tabIndex=-1;focus=order[i+delta]
  const next=$('[data-square="'+focus+'"]')!;next.tabIndex=0;next.focus()
})
type PieceDrag={
  pointer:number;game:Game;flipped:boolean;board:HTMLElement;source:HTMLElement
  square:number;x:number;y:number;ghost?:HTMLElement
}
let drag:PieceDrag|null=null
let suppressDragClick=false
function finishDrag(){
  const current=drag
  drag=null
  if(!current)return
  current.source.classList.remove('piece-lifted')
  current.ghost?.remove()
  if(current.board.hasPointerCapture(current.pointer))current.board.releasePointerCapture(current.pointer)
}
root.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0)return
  suppressDragClick=false
  if(event.defaultPrevented||drag||!canAct()||!prefs.drag||absolve||!m)return
  const tile=(event.target as Element).closest<HTMLElement>('.game .board [data-piece-drag]')
  const board=tile?.closest<HTMLElement>('.board')
  const source=tile?.querySelector<HTMLElement>('.piece')
  if(!tile||!board||!source||board.classList.contains('rc-annotation-drawing'))return
  drag={pointer:event.pointerId,game:m.game,flipped,board,source,square:Number(tile.dataset.square),x:event.clientX,y:event.clientY}
})
window.addEventListener('pointermove',event=>{
  const current=drag
  if(!current||event.pointerId!==current.pointer)return
  if(!current.ghost){
    if(Math.hypot(event.clientX-current.x,event.clientY-current.y)<5)return
    const ghost=current.source.cloneNode(true) as HTMLElement
    ghost.classList.add('piece-drag-ghost')
    ghost.setAttribute('aria-hidden','true')
    ghost.style.fontSize=getComputedStyle(current.source).fontSize
    document.body.appendChild(ghost)
    current.ghost=ghost
    current.source.classList.add('piece-lifted')
    current.board.setPointerCapture(event.pointerId)
    suppressDragClick=true
    selected=current.square
    focus=current.square
    status=''
    unlockAudio()
    render()
  }
  current.ghost.style.left=event.clientX+'px'
  current.ghost.style.top=event.clientY+'px'
})
window.addEventListener('pointerup',event=>{
  const current=drag
  if(!current||event.pointerId!==current.pointer)return
  const target=current.ghost?document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-square]'):null
  finishDrag()
  if(target&&current.board.contains(target)&&Number(target.dataset.square)!==current.square){
    focus=Number(target.dataset.square)
    square(focus,true)
  }
})
window.addEventListener('pointercancel',event=>{if(event.pointerId===drag?.pointer)finishDrag()})
root.addEventListener('lostpointercapture',event=>{
  if(event.target===drag?.board&&event.pointerId===drag?.pointer)finishDrag()
})
window.addEventListener('blur',()=>finishDrag())
root.addEventListener('click',event=>{
  if(!suppressDragClick||!event.detail)return
  suppressDragClick=false
  event.preventDefault()
  event.stopImmediatePropagation()
},true)
const route=()=>{
  const gameId=new URLSearchParams(location.search).get('game')
  const puzzleId=new URLSearchParams(location.search).get('practice-puzzle')
  const page=location.hash.slice(1)
  const receipt=new URLSearchParams(page).get('account-deletion')
  if(receipt&&/^[a-f0-9]{32}$/.test(receipt))void accountDeletionReceipt(receipt)
  else if(gameId&&/^[a-f0-9]{32}$/.test(gameId))void online(gameId).catch(e=>tell(e.message))
  else if(puzzleId!==null&&/^\d+$/.test(puzzleId)&&Number(puzzleId)<puzzleCount)local('bot',{seconds:0,increment:0},false,Number(puzzleId))
  else if(page==='bots')openBotPicker()
  else if(page==='tournaments'||page.startsWith('tournaments/')){
    const [target,query]=page.slice('tournaments'.length).split('?')
    const key=target.slice(1)
    const invitation=new URLSearchParams(query).get('invite')
    void account('tournaments',tournamentId.test(key)?key:'',invitation&&tournamentId.test(invitation)?invitation:null)
      .catch(e=>$('#account')?.replaceChildren(e.message))
  }
  else if(page==='accounts'){
    goHome()
    void login().then(()=>{render();return showAccounts()}).catch(e=>tell(e.message))
  }
  else if(page==='settings'){goHome();settings()}
  else if(['profile','friends','admin','stats','watch','leaders','distribution'].includes(page))void account(page).catch(e=>$('#account')?.replaceChildren(e.message))
  else if(location.hash==='#daily')void openDaily().catch(e=>$('#daily-status')?.replaceChildren(e.message))
  else if(mode!=='home'||!root.hasChildNodes()){
    // Old links to the homepage guide now open the rules.
    if(location.hash==='#how-to-play'){location.replace('/rules/');return}
    goHome()
  }
}
window.addEventListener('popstate',route)
const link=new URLSearchParams(location.hash.slice(1)).get('email')
if(link&&/^[a-f0-9]{64}$/.test(link)){
  emailCode=link
  history.replaceState({},'',location.pathname+location.search)
  render()
  void emailRedeem()
}else route()
void login().then(async user=>{
  if(user.account)void refreshGameInvites()
  const room=stored<string>(savedRoom)
  if(mode==='home'&&room&&/^[a-f0-9]{32}$/.test(room)){
    const check=await api<{resumable:boolean}>('room/'+room+'/resume-status').catch(()=>null)
    if(check&&!check.resumable&&stored<string>(savedRoom)===room)remember(savedRoom,null)
  }
  if((mode==='home'&&!queue||mode==='bot'&&quickBot&&user.admin)&&!$<HTMLDialogElement>('#modal')?.open)render()
}).catch(()=>{})
