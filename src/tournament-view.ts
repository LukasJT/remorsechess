import {escapeHTML as safe} from './social-view.ts'
import type {Control} from './match.ts'
import type {TournamentSummary,TournamentView} from './tournaments.ts'

export const tournamentLink=(id:string,invite?:string)=>'/#tournaments/'+id+(invite?'?invite='+invite:'')
const statusNames={
  registration:'Registration open',
  running:'In progress',
  finished:'Finished',
  cancelled:'Cancelled',
}
type ClockLabel=(control:Control)=>string

export function tournamentIndex(events:TournamentSummary[],account:boolean,official:boolean,clock:ClockLabel){
  const section=(isOfficial:boolean)=>{
    const name=isOfficial?'Official Tournaments':'Player Tournaments'
    const rows=events.filter(event=>event.official===isOfficial).sort((a,b)=>
      Number(a.status==='finished'||a.status==='cancelled')-Number(b.status==='finished'||b.status==='cancelled')||b.created-a.created)
    return '<section class="tournament-section"><h2>'+name+'</h2>'+
      (rows.length?'<ul class="tournament-list">'+rows.map(event=>'<li><a href="'+tournamentLink(event.id)+'">'+
        '<strong>'+safe(event.title)+'</strong><span>'+statusNames[event.status]+' · '+clock(event.control)+' · '+event.players+'/'+event.capacity+' players</span></a></li>').join('')+
        '</ul>':'<p>No tournaments to show.</p>')+
      (isOfficial&&!official?'':account?'<details class="tournament-create"><summary>Create '+(isOfficial?'official':'player')+' tournament</summary>'+
        '<form data-tournament-create="'+(isOfficial?'official':'player')+'"><label>Tournament name<input name="title" maxlength="60" required></label>'+
        '<div class="tournament-fields"><label>Base time (seconds)<input name="seconds" type="number" min="30" max="3600" value="300" required></label>'+
        '<label>Increment (seconds)<input name="increment" type="number" min="0" max="180" value="3" required></label>'+
        '<label>Player limit<input name="capacity" type="number" min="2" max="32" value="8" required></label>'+
        '<label>Maximum rounds<input name="rounds" type="number" min="1" max="9" value="3" required></label>'+
        '<label>Who can join<select name="access"><option value="open">Anyone signed in</option><option value="invite">Invite link only</option></select></label></div>'+
        '<button class="primary">Create tournament</button></form></details>':'<button data-do="sign-in">Sign in to create a tournament</button>')+
      '</section>'
  }
  return '<h1>Tournaments</h1><p id="tournament-status" role="status"></p>'+section(true)+section(false)
}

export function tournamentDetail(view:TournamentView,account:boolean,invite:string|null,clock:ClockLabel){
  const {tournament:t,rounds,standings}=view
  const action=(key:string,label:string,kind='')=>'<button type="button" data-tournament-action="'+key+'" class="'+kind+'">'+label+'</button>'
  const current=rounds.at(-1)
  const mine=current?.games.find(game=>game.playing&&!game.result)
  const registration=t.status==='registration'
  const leader=standings.find(row=>!row.removed)
  const winners=t.status==='finished'&&leader?standings
    .filter(row=>!row.removed&&row.score===leader.score&&row.tiebreak===leader.tiebreak)
    .map(row=>'@'+safe(row.name)):[]
  const controls=registration?
    (account?view.joined?action('leave','Leave'):t.players>=t.capacity?'<span>Tournament full</span>':
      t.access==='invite'&&!invite&&!view.invite?'<span>Invitation required</span>':action('join','Join tournament','primary'):
      '<button data-do="sign-in">Sign in to join</button>')+
    (view.host?(t.players>=2?action('start','Start tournament','primary'):'<span>Two players required to start.</span>')+
      action('cancel','Cancel tournament'):'')+(view.invite?action('copy','Copy invite link'):''):''
  return '<p><a href="/#tournaments">← Tournaments</a></p><h1>'+safe(t.title)+'</h1>'+
    '<p class="tournament-meta">'+(t.official?'Official tournament':'Player tournament')+' · Hosted by @'+safe(t.host)+'</p>'+
    '<p>'+statusNames[t.status]+' · '+clock(t.control)+' · '+t.players+'/'+t.capacity+' players · Up to '+t.rounds+' rounds</p>'+
    '<div class="tournament-actions">'+controls+(mine&&t.status==='running'&&!view.removed?'<a class="primary tournament-play" href="/?game='+mine.id+'">Open your game</a>':'')+'</div>'+
    '<p id="tournament-status" role="status"></p>'+
    (view.removed?'<p>You were removed from this tournament.</p>':'')+
    (view.updating?'<p>Updating pairings and results…</p>':'')+
    (winners.length?'<p><strong>'+winners.join(', ')+'</strong> '+(winners.length===1?'wins the tournament.':'share first place.')+'</p>':'')+
    (rounds.length?'<div class="tournament-rounds">'+[...rounds].reverse().map(round=>
      '<section class="tournament-section"><h2>Round '+round.number+'</h2>'+
      (round.bye?'<p>Bye and one point for '+safe(round.bye)+'.</p>':'')+
      '<ul class="tournament-list">'+round.games.map(game=>'<li><a href="/?game='+game.id+'"><strong>'+safe(game.white)+' vs '+safe(game.black)+'</strong><span>'+
        (game.result?'Replay · '+(game.result.winner?safe(game[game.result.winner])+' won':'Draw'):
          game.playing&&!view.removed?'Play':'Watch')+'</span></a></li>').join('')+'</ul></section>').join('')+'</div>':'')+
    (standings.length?'<section class="tournament-section"><h2>Standings</h2><table class="tournament-standings">'+
      '<thead><tr><th scope="col">Player</th><th scope="col">Points</th><th scope="col">Tiebreak</th></tr></thead><tbody>'+
      standings.map(row=>'<tr><th scope="row">'+safe(row.name)+(row.removed?' <small>Removed</small>':'')+
        (view.host&&t.official&&t.status==='running'&&!row.removed&&!view.updating?
          ' <button type="button" data-tournament-action="remove" data-player-name="'+safe(row.name)+'" aria-label="Remove '+safe(row.name)+'">Remove</button>':'')+
        '</th><td>'+row.score+'</td><td>'+row.tiebreak+'</td></tr>').join('')+'</tbody></table></section>':'')
}
