// The developer's copy, shared by the homepage, rules page, in-game rules and practice coach.
export const tagline='Captures Have Consequences'
export const introduction='Remorse Chess is the TikTok chess variant that fundamentally changes the way pieces capture. Not every piece is the same! Some may feel guilt, others may find pleasure, but only chance will tell. Do you have what it takes to lead pieces that think for themselves?'
export const welcome='Remorse Chess starts out like a game of Standard Chess. The pieces move and capture as they normally would (aka their Standard Version), but making a capture may result in an unexpected outcome! Not to worry, each outcome will come to an end, one way or another...'

export const reactions=[
  {roll:'1',name:'Devastated',flavor:'The piece deeply regrets the act of capturing and can’t live with what has happened.',
    effect:'Devastated pieces will become immobile, frozen by the weight of their guilt. The piece will self-capture after 3 full turns. Devastated pieces can still block attacks, but won’t cause checks.'},
  {roll:'2–3',name:'Guilt-Ridden',flavor:'The piece regrets its action and will not capture again for as long as it carries its guilt.',
    effect:'Guilt-Ridden pieces will become pacifists, meaning they will move as their Standard Version, but will not make captures. Guilt-Ridden pieces can still block attacks, but won’t cause checks.'},
  {roll:'4–5',name:'Unaffected',flavor:'War is hell. Kill or be killed, the piece reasons.',
    effect:'Unaffected pieces are exactly that... unaffected. They will move and capture as their Standard Version.'},
  {roll:'6',name:'Berserker',flavor:'That felt good... like... really good!',
    effect:'Pieces that have gone Berserk have discovered their new obsession. They can no longer be reasoned with, and they only wish to capture again. After making its second capture, a Berserker will be awarded an extra move. Berserkers are limited to two moves per turn. The extra move is optional, and a player may skip it if they wish.'},
] as const

export const rules={
  reaction:'When a piece makes its first capture, a player rolls a D6 to determine the piece’s Capture Reaction. The following outcomes will occur based on the roll:',
  repeat:'When a piece is assigned a Capture Reaction, it will maintain this reaction for every subsequent capture.',
  repeatExample:'A Rook makes its first capture. The player rolls a 2, and the Rook becomes Guilt-Ridden. Over the course of play, the player Absolves the Rook with a Bishop. The Rook returns to its Standard Version, but the Capture Reaction remains assigned. Should the Rook make a second capture, it will automatically become Guilt-Ridden. The same goes for the third, fourth, fifth, etc.',
  mercy:'Devastated pieces no longer wish to remain on the board. If a piece captures a Devastated piece, it will not trigger a Capture Reaction.',
  unthinkable:'If a piece captures a Bishop, the piece will immediately become Devastated. This is a temporary effect and will be cured following Absolution. Kings, Berserkers, and Bloodlusted Berserkers simply do not care. Therefore, they will be Unaffected.',
  knight:'The Knight has been trained for combat, but that doesn’t make it immune to its actions. A Knight’s first capture will not trigger a Capture Reaction, but a second capture will.',
  bloodlust:'As you have learned, Berserkers are crazy. But did you know they could become even crazier? When a Berserker makes three captures in total (including its first capture), it will go entirely wacko, becoming Bloodlusted. A Bloodlusted Berserker will only make a move if it can capture another piece. It no longer cares about what is right or wrong, so it will target whatever it can kill. This means it will even capture pieces of the same color. Oh, the humanity! After making a capture, a Bloodlusted Berserker will be awarded a second move. Bloodlusted Berserkers are limited to two moves per turn. The second move is forced, so be careful not to capture your own King.',
  absolution:'During the course of play, pieces will become Guilt-Ridden, or even worse... Devastated. Luckily, the Bishop is here to save them! Bishops will “Absolve” friendly pieces of their guilt, returning them to their Standard Version. Any Guilt-Ridden or Devastated piece adjacent to a Bishop will be Absolved after one full turn. Absolution is a passive effect, so a player can move a different piece on their turn, and Absolution will still occur. Multiple pieces can be Absolved at once.',
  absolutionMoves:'If a piece moves during Absolution, it will still be Absolved if the move ends adjacent to the same Bishop. However, if the Bishop moves during Absolution, the affected pieces will not be Absolved.',
  absolutionExamples:[
    'White moves a Bishop to G4 to Absolve a Guilt-Ridden Pawn on F3. Black makes a move. White moves the F3 Pawn to F4. Black makes a move. On White’s turn, the Guilt-Ridden Pawn (now on F4) is Absolved.',
    'White has a Bishop on G5 and a Guilt-Ridden Pawn on G3. White moves the Pawn to G4. Black makes a move threatening the Bishop. White moves the Bishop to H4. Black makes a move threatening the Bishop. White moves the Bishop to G3. Even though the Bishop has remained adjacent to the G4 Pawn, it has continued to move, so the G4 Pawn will not be Absolved.',
  ],
  pacifist:'Bishops believe capturing is abhorrent and will not partake in the bloodshed. Bishops will remain pacifists throughout the game, meaning they will move as their Standard Version, but will not make captures. Therefore, Bishops do not need to be Absolved.',
  magicMan:'Berserkers and Bloodlusted Berserkers cannot be reasoned with, nor do they care to be Absolved of their affliction.',
  shameIntro:'How can you fight for those bringing devastation to this world? Have you no shame? Join us and fight for a cause that is righteous and just!',
  shame:'When a Bishop sits adjacent to an opposing piece, it will cast Shame on the piece for each turn it is adjacent. Shame will deteriorate the morale of the piece, putting guilt on its shoulders over time. If a Bishop sits next to an opposing piece for one full turn, the opposing piece will become Guilt-Ridden. After another turn, the opposing piece will become Devastated. After another turn, the Bishop will “save” the opposing piece, Converting it to the player’s army. A Converted piece is Reborn. Reborn pieces will not keep their previous Capture Reaction, so a player will roll for the piece after it makes its first capture.',
  shameState:'If a Bishop sits next to an opposing piece that is already Guilt-Ridden or Devastated, the piece will deteriorate from its current state to the point of Conversion. Multiple Bishops will not accelerate this process. Shame is a passive effect, so a player can move a different piece on their turn, and Shame will still occur. Multiple pieces can be Shamed at once.',
  shameMoves:'Similar to Absolution, if a piece being Shamed moves, it will still be Shamed if the move ends adjacent to the same Bishop. However, if the Bishop moves, the affected pieces will not be Shamed. See the examples under Absolution.',
  shameBlocked:'If a friendly Bishop is adjacent to an ally being Shamed, the Shame effect will be nullified (meaning the opposing Bishop will no longer cast Shame on that piece), and the afflicted piece will be Absolved after one full turn. The effects of Shame differ from a Capture Reaction. Shame is temporary and will be removed entirely after Absolution.',
  heresy:'Bishops cannot be Shamed by opposing Bishops.',
  prideful:'Berserkers and Bloodlusted Berserkers cannot be reasoned with, nor do they feel Shame for their actions.',
  promotion:'When a Pawn reaches the back rank, it can promote to a Knight, Bishop, Rook, or Queen. Pawns will carry their Capture Reaction to the promoted piece.',
  righteous:'If a Pawn promotes to a Bishop, it will be Reborn. The promoted Bishop will start with a clean slate and become a pacifist, nullifying all previous afflictions. Yes, this includes the Bloodlusted Berserker.',
  rally:'The King has a new effect called “Rally the Troops.” Whenever a Guilt-Ridden or Devastated piece is adjacent to its King, it will remember it is fighting for the Crown and immediately be relieved of its guilt, returning to its Standard Version.',
  madman:'Berserkers and Bloodlusted Berserkers cannot be reasoned with, nor do they care to listen to the King. They will not be relieved of their affliction.',
  castling:'The rules of Standard Chess apply.',
  enPassant:'This move is rare enough as is. En Passant will not trigger a Capture Reaction because it is cool as hell.',
  kingCapture:'Bloodlusted Berserkers do not care that the King is the most important piece on the board. If the King is the only piece they can capture on their second move, they will capture him.',
  kingUnaffected:'The King is the one who called for the battle. The King will remain Unaffected by captures.',
  kingShame:'Bishops cannot cast Shame on a King, for in the King’s mind, his decisions are the most righteous.',
} as const

export const bishopModeLabels={newest:'Newest rules',devastate:'Bishops capture · Killing one Devastates',ordinary:'Bishops capture · Killing one is an ordinary capture'} as const
const bishopsCapture='In this mode, Bishops can capture and give check. They roll for a Capture Reaction like most other pieces.'
const bishopCaptured={
  devastate:rules.unthinkable,
  ordinary:'In this mode, capturing a Bishop does not automatically Devastate a piece. It follows the same rules as capturing any other piece.',
}
export const rebornBishop='If a Pawn promotes to a Bishop, it will be Reborn. The promoted Bishop will start with a clean slate, nullifying all previous afflictions. Yes, this includes the Bloodlusted Berserker. In this mode, the Bishop can capture.'

const paragraph=(text:string)=>'<p>'+text+'</p>'
const named=(title:string,text:string)=>'<p><strong>'+title+'</strong> '+text+'</p>'
const exceptions=(label:string,...items:string[])=>'<h3>'+label+'</h3>'+items.join('')

export const ruleSections:readonly {id:string;title:string;html:string}[]=[
  {id:'welcome',title:'Welcome to Remorse Chess!',html:paragraph(welcome)},
  {id:'dice',title:'Reactions to Capture',html:paragraph(rules.reaction)+
    '<table class="rolls"><thead><tr><th scope="col">Roll</th><th scope="col">Outcome</th></tr></thead><tbody>'+
    reactions.map(r=>'<tr><th scope="row">'+r.roll+'</th><td><strong>'+r.name+'.</strong> <em>'+r.flavor+'</em><br>'+r.effect+'</td></tr>').join('')+'</tbody></table>'+
    paragraph(rules.repeat)+named('Example.',rules.repeatExample)+
    exceptions('Exceptions',named('Mercy Kill.',rules.mercy),named('The Unthinkable.',rules.unthinkable),named('Battle Hardened.',rules.knight))},
  {id:'bonus',title:'Bloodlust',html:paragraph(rules.bloodlust)},
  {id:'absolution',title:'Absolution',html:paragraph(rules.absolution)+paragraph(rules.absolutionMoves)+
    rules.absolutionExamples.map(text=>named('Example.',text)).join('')+
    exceptions('Exceptions',named('How Uncouth!',rules.pacifist),named('I Like Your Funny Words, Magic Man.',rules.magicMan))},
  {id:'shame',title:'Shame &amp; Conversion',html:'<p><em>'+rules.shameIntro+'</em></p>'+
    [rules.shame,rules.shameState,rules.shameMoves,rules.shameBlocked].map(paragraph).join('')+
    exceptions('Exceptions',named('Heresy!',rules.heresy),named('You Cannot Shame the Prideful.',rules.prideful))},
  {id:'promotion',title:'Promotions',html:paragraph(rules.promotion)+exceptions('Exception',named('Path of the Righteous.',rules.righteous))},
  {id:'rally',title:'Rally the Troops!',html:paragraph(rules.rally)+exceptions('Exception',named('What Is a Crown to a Madman?',rules.madman))},
  {id:'special',title:'Loose Ends',html:named('Castling.',rules.castling)+named('Holy Hell! En Passant!',rules.enPassant)+
    named('The King Is but a Man.',rules.kingCapture)+named('I Wanted to Be Here.',rules.kingUnaffected)+named('Says Who? I’m the King!',rules.kingShame)},
]
export const rulesContents=ruleSections.map(s=>'<li><a href="#'+s.id+'">'+s.title+'</a></li>').join('')
export const rulesArticle=ruleSections.map(s=>'<section id="'+s.id+'"><h2>'+s.title+'</h2>'+s.html+'</section>').join('\n')
export function rulesSummaryFor(bishops?:'devastate'|'ordinary'){
  if(!bishops)return rulesSummary
  return '<p><strong>'+bishopModeLabels[bishops]+'</strong></p>'+rulesSummary
    .replace(rules.unthinkable,()=>bishopCaptured[bishops])
    .replace('How Uncouth!','Bishops Can Capture.').replace(rules.pacifist,()=>bishopsCapture)
    .replace(rules.righteous,()=>rebornBishop)
}
export const rulesSummary=ruleSections.map(s=>'<section><h3>'+s.title+'</h3>'+s.html.replaceAll('<h3>','<h4>').replaceAll('</h3>','</h4>')+'</section>').join('')
