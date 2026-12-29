// Change display text only. Keep spaces between English words and line breaks in quotations.
export function compact(text){
 return text.replace(/(\S)[ \t\u00a0\u3000]+(?=(\S))/gu,(gap,left,right)=>{
  if(/[a-z]/i.test(left)&&/[a-z]/i.test(right))return left+' '
  if(/\d/.test(left)&&/[\d#]/.test(right))return left+'·'
  if(/[a-z0-9％%#·/]/i.test(left+right))return left
  return gap
 })
}

export function formatPage(root){
 const skip='textarea,script,style,pre,code,[contenteditable],.mynote'
 const attrs=['title','placeholder','aria-label','alt']
 function format(node){
  if(node.nodeType===3){
   if(!/\S/.test(node.data))return
   const value=compact(node.data)
   if(value!==node.data)node.data=value
   return
  }
  if(node.nodeType!==1||node.matches(skip))return
  if(node.hasAttributes())for(const attr of attrs){
   const raw=node.getAttribute(attr)
   if(raw&&raw!==compact(raw))node.setAttribute(attr,compact(raw))
  }
  for(const child of node.childNodes)format(child)
 }
 format(root)
 // Panels, quiz questions, pagination and the mascot update outside the main route.
 new MutationObserver(records=>{
  for(const r of records){
   if(!r.target.isConnected||r.target.closest(skip))continue
   for(const node of r.addedNodes)if(node.isConnected)format(node)
  }
 }).observe(root,{childList:true,subtree:true})
}
