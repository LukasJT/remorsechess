import type {Side} from './rules.ts'

// Persist phrase IDs only. Clients cannot send arbitrary text to another player.
export const chatPhrases={
  hello:'Hello!',
  goodLuck:'Good luck!',
  haveFun:'Have fun!',
  niceMove:'Nice move!',
  wellPlayed:'Well played!',
  closeGame:'That was close!',
  thinking:'I’m thinking.',
  thanks:'Thanks!',
  goodGame:'Good game!',
} as const

export type ChatPhrase=keyof typeof chatPhrases
export type GameChat={
  state:'pending'|'accepted'|'closed'
  from:Side
  version:number
  messages:{side:Side;phrase:ChatPhrase;at:number}[]
}

export function updateChat(chat:GameChat|undefined,side:Side,action:unknown,phrase:unknown,now:number):GameChat|undefined{
  if(!chat)return action==='request'?{state:'pending',from:side,version:1,messages:[]}:undefined
  if(chat.state==='closed')return
  if(action==='close'||(action==='decline'&&chat.state==='pending'&&side!==chat.from))
    return {...chat,state:'closed',version:chat.version+1}
  if(action==='accept'&&chat.state==='pending'&&side!==chat.from)
    return {...chat,state:'accepted',version:chat.version+1}
  if(action!=='message'||chat.state!=='accepted'||typeof phrase!=='string'||!Object.hasOwn(chatPhrases,phrase))return
  const last=chat.messages.findLast(message=>message.side===side)
  if(last&&now-last.at<1500)return
  return {...chat,version:chat.version+1,messages:[...chat.messages.slice(-39),{side,phrase:phrase as ChatPhrase,at:now}]}
}
