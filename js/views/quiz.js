import {rank,record,wall} from '../achievements.js'
import {db,get} from '../data.js'
import {state,mistake} from '../store.js'
import {h,heading,go,copy,icon,num} from '../ui.js'
import {jump,progress} from '../cards.js'
import {react} from '../live2d-mascot.js'
import {manquReact} from '../manqu-pet.js'
let game=null
function shuffle(arr){
 const a=[...arr]
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[a[i],a[j]]=[a[j],a[i]]
 }
 return a
}
function next(){
 const x=game.list[game.i]
 if(x){game.options=shuffle(x.options);game.choice=null}
}
export function play(btn){
 const a=btn.dataset
 if(a.test){
  const list=a.test==='wrong'?state.wrong.map(n=>get('q'+n)):db.quiz
  game={list:shuffle(list).slice(0,+a.test||120),i:0,ok:0,choice:null}
  next()
 }else if(a.answer!==undefined&&game.choice===null){
  const x=game.list[game.i]
  game.choice=+a.answer
  const correct=game.options[game.choice]===x.answer
  if(correct)game.ok++
  mistake(x.id,!correct)
  react(correct?'right':'wrong')
  manquReact(correct?'right':'wrong')
 }else if(a.next!==undefined){game.i++;next();if(game.i===game.list.length)record('best',Math.round(game.ok/game.list.length*100))}
 else if(a.score!==undefined)copy(game.text)
 else if(a.quit!==undefined)game=null
}
export function quiz(){
 const intro=heading('绿冻浓度自测','Hazel Quiz · 120 题　/　作答后可空降原片',12)
 if(!game)return intro+`<div class="grid modes">${[['10','随机速测','10 题'],['20','进阶挑战','20 题'],['120','全通马拉松','120 题'],['wrong','错题重练',state.wrong.length+' 题']].map(([k,t,n])=>`<button class="paper" data-test="${k}" ${k==='wrong'&&!state.wrong.length?'disabled':''}><small>${n}</small><h2>${t} ${icon('arrow')}</h2></button>`).join('')}</div><a class="primary" href="#review">题库总览 · 背题模式</a>`
 const {list,i,ok,choice,options}=game,x=list[i],n=list.length
 if(!x){
  const p=Math.round(ok/n*100),title=rank(p)
  game.text=`我的灰泽满绿冻浓度是${p}%！答对${ok}/${n}题，获得「${title}」。${location.href}`
  return intro+`<section class="paper grade"><small>高一八班 · 绿冻浓度鉴定</small><h1>${title}</h1><h2>${p}%　·　${ok} / ${n}</h2><button class="primary" data-score>复制战绩</button> <button data-quit>再测一次</button></section>`+wall()
 }
 const locked=choice!==null
 return intro+`<section class="paper test"><div class="row between"><b>第 ${i+1} / ${n} 题</b><button data-quit>结束本轮</button></div>${progress(i+Number(locked),n)}
 <h2>${h(x.title)}</h2>${options.map((v,j)=>`<button class="option ${locked?(v===x.answer?'correct':j===choice?'wrong':''):''}" data-answer="${j}" ${locked?'disabled':''}>${'ABCD'[j]}、${h(v)}</button>`).join('')}
 ${locked?`<p role="status"><b>${options[choice]===x.answer?'答对了！':'答错了，正确答案是 '+h(x.answer)}</b></p><div class="row">${jump(x)} ${x.seq?go('e'+x.seq,num(x.seq)):''}<button class="primary" data-next>${i===n-1?'领取鉴定卡':'下一题'} ${icon('arrow')}</button></div>`:''}</section>`
}

