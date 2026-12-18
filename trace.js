;(function () {
  const teal='#006e62', rust='#ac501f', ink='#183d39', grey='#526962', pale='#e3f2eb', sand='#fbe9d3'
  const seq=n=>Array.from({length:n},(_,i)=>i)
  const fmt=x=>Number(x.toFixed(3))
  function moeExample() {
    const tokens=[{name:'微',x:[1,2]},{name:'风',x:[2,1]}]
    const router=[[2,-1,1],[-1,2,0],[2,0,0],[1,0,-1]]
    const byToken=tokens.flatMap((token,i)=>{
      const scores=router.map(([a,b,bias])=>a*token.x[0]+b*token.x[1]+bias)
      token.scores=scores
      const ids=seq(scores.length).sort((a,b)=>scores[b]-scores[a]||a-b).slice(0,2)
      const mass=ids.map(e=>Math.exp(scores[e]-scores[ids[0]]))
      const total=mass[0]+mass[1]
      token.routes=ids.map((e,j)=>({token:i,e,w:mass[j]/total}))
      return token.routes
    })
    const grouped=byToken.slice().sort((a,b)=>a.e-b.e)
    const sizes=seq(router.length).map(e=>grouped.filter(r=>r.e===e).length)
    const offsets=[0],starts=[0],groups=[]
    sizes.forEach((count,e)=>{
      offsets.push(offsets[e]+count)
      const blocks=Math.ceil(count/128)
      starts.push(starts[e]+blocks*128)
      for(let k=0;k<blocks;k++) groups.push(e)
    })
    const x=tokens[1].x
    const projections={
      0:{gate:[0,1],up:[1,0],down:[1,2]},
      2:{gate:[0.5,0],up:[1,1],down:[2,1]}
    }
    const dot=v=>v[0]*x[0]+v[1]*x[1]
    tokens[1].routes.forEach(route=>{
      const {gate,up,down}=projections[route.e]
      const g=dot(gate), h=g/(1+Math.exp(-g))*dot(up)
      route.result=down.map(d=>d*h)
    })
    return {tokens,byToken,grouped,sizes,offsets,starts,groups}
  }
  const moe=document.querySelector('#fig-07, #fig-08, #fig-09, #fig-combine') && moeExample()

  function diagram(fig) {
    const id=fig.dataset.lesson
    fig.classList.add('lab')
    fig.innerHTML='<figcaption></figcaption><div class="knobs"></div><svg viewBox="0 0 460 230"></svg><div class="finding" aria-live="polite"></div>'
    const svg=fig.querySelector('svg'), knobs=fig.querySelector('.knobs'), finding=fig.querySelector('.finding')
    const state=[], redraw=[], nodes=new Map()
    let cursor, draw
    function mark(type,attrs,content) {
      const key=cursor++
      let el=nodes.get(key)
      if(!el) {
        el=document.createElementNS(svg.namespaceURI,type)
        nodes.set(key,el)
        svg.append(el)
      }
      for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v)
      if(content!==undefined) el.textContent=content
      return el
    }
    const label=(x,y,t,fill=ink,anchor='middle')=>mark('text',{x,y:y+6,fill,'text-anchor':anchor},t)
    function box(x,y,w,h,fill=pale) {
      return mark('rect',{x:x-w/2,y:y-h/2,width:w,height:h,rx:4,fill})
    }
    function cell(x,y,w,t,bg=pale,color=ink) {
      box(x,y,w,32,bg)
      label(x,y,t,color)
    }
    function line(x,y,u,v,c=teal,width=2,bend=false) {
      const mid=(y+v)/2
      return mark('path',{d:'M'+x+' '+y+(bend?' C'+x+' '+mid+' '+u+' '+mid+' ':' L')+u+' '+v,stroke:c,'stroke-width':width,fill:'none','stroke-linecap':'round'})
    }
    const point=(cx,cy,r,c)=>mark('circle',{cx,cy,r,fill:c})
    function update(){
      cursor=0
      redraw.forEach(fn=>fn())
      finding.textContent=draw(...state)
    }
    function init(title,height,renderer) {
      fig.querySelector('figcaption').textContent=title
      svg.setAttribute('viewBox','0 0 460 '+height)
      svg.setAttribute('aria-label',title)
      draw=renderer
      update()
    }
    function range(name,min,max,start,step=1){
      const i=state.push(start)-1, wrap=document.createElement('label')
      wrap.innerHTML='<span>'+name+'</span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+start+'"><output></output>'
      knobs.append(wrap)
      const input=wrap.querySelector('input')
      input.oninput=()=>{state[i]=+input.value;update()}
      redraw.push(()=>wrap.lastChild.value=state[i])
    }
    function choose(name,items,start=0) {
      const i=state.push(start)-1, wrap=document.createElement('div')
      wrap.innerHTML='<span>'+name+'</span>'
      knobs.append(wrap)
      items.forEach((s,j)=>{
        const b=document.createElement('button')
        b.type='button'
        b.textContent=s
        b.onclick=()=>{state[i]=j;update()}
        wrap.append(b)
        redraw.push(()=>b.setAttribute('aria-pressed',state[i]===j))
      })
    }
    function transfer(path,color) {
      const dot=mark('circle',{r:6,fill:color,stroke:'white','stroke-width':2,visibility:'hidden'})
      dot.replaceChildren()
      if(!finding.textContent || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const move=document.createElementNS(svg.namespaceURI,'animateMotion')
      move.setAttribute('path',path)
      move.setAttribute('dur','680ms')
      move.setAttribute('begin','indefinite')
      move.addEventListener('endEvent',()=>{if(move.parentNode) dot.setAttribute('visibility','hidden')})
      dot.append(move)
      dot.setAttribute('visibility','visible')
      move.beginElement()
    }
    if(id==='threads'){
      choose('线程块',['0','1','2'],2)
      range('块内线程号',0,255,0)
      init('线程编号与尾块边界',193,(b,t)=>{
        const idx=256*b+t, live=idx<515
        seq(3).forEach(i=>{
          const x=80+150*i
          cell(x,23,141,'块 '+i+' · '+(i===2?3:256)+' 个有效',i===b?teal:pale,i===b?'white':ink)
        })
        line(80+150*b,41,230,73,teal,2,true)
        const first=Math.min(248,Math.max(0,t-3))
        label(230,86,'局部放大 · 线程 '+first+' 到 '+(first+7),grey)
        seq(8).forEach(i=>{
          const n=b*256+first+i
          cell(34+i*56,123,51,n,n===idx?(live?teal:rust):n<515?pale:sand,n===idx?'white':ink)
        })
        label(230,166,b+' × 256 + '+t+' = '+idx+(live?'  < 515，执行加法':'  ≥ 515，跳过读写'),live?teal:rust)
        return live ? '线程 '+t+' 读取 A['+idx+'] 和 B['+idx+']，相加后写入 C['+idx+']。' : '数组的最后一个下标是 514。线程 '+t+' 算出的下标是 '+idx+'，因此跳过读写。'
      })
    }
    if(id==='layout'){
      choose('连续方向',['按行','按列'])
      range('行 r',0,1,1)
      range('列 c',0,3,2)
      init('矩阵坐标与内存偏移',211,(col,r,c)=>{
        const at=i=>col?(i%4)*2+(i>>2):i, pick=r*4+c
        const x=i=>126+69*(i%4), y=i=>23+38*(i>>2), u=i=>34+56*at(i)
        const letter=i=>'ABCDEFGH'[i]
        const curve=line(x(pick),78,u(pick),132,teal,2,true)
        seq(8).forEach(i=>{
          const bg=i===pick?teal:pale, fg=i===pick?'white':ink
          cell(x(i),y(i),62,letter(i),bg,fg)
          cell(u(i),149,50,letter(i),bg,fg)
          label(34+56*i,187,i,grey)
        })
        transfer('M'+x(pick)+' '+y(pick)+' L'+curve.getAttribute('d').slice(1),teal)
        return letter(pick)+' 在 ['+r+', '+c+']。'+(col?'向下走一格跨 1 个元素，向右跨 2 个。':'向下走一格跨 4 个元素，向右跨 1 个。')+'从 0 开始数，偏移量为 '+r+' × '+(col?1:4)+' + '+c+' × '+(col?2:1)+' = '+at(pick)+'。'
      })
    }
    if(id==='broadcast'){
      let selected=6
      choose('系数分配',['每列一个','每行一个','共用一个'])
      init('选择输出格，查看系数的偏移量',229,mode=>{
        const weights=[[1,2,3,4],[2,4],[3]][mode]
        const [sr,sc]=[[0,1],[1,0],[0,0]][mode]
        const key=i=>Math.floor(i/4)*sr+i%4*sc
        const k=key(selected)
        const name=j=>['w['+j+']','w['+j+', 0]','w'][mode]
        const shape=['(1, 4)','(2, 1)','(1, 1)'][mode]
        const x=j=>230+(j-(weights.length-1)/2)*112
        seq(4).forEach(j=>{
          const visible=j<weights.length
          cell(visible?x(j):230,22,106,visible?name(j)+' = '+weights[j]:'',
            !visible?'transparent':j===k?rust:sand,j===k?'white':ink)
        })
        label(230,62,'w '+shape+' → (2, 4)　·　stride = ('+sr+', '+sc+')',teal)
        seq(8).forEach(i=>{
          const r=i>>2,c=i%4,u=62+112*c,v=115+74*r
          const a=i+1,b=weights[key(i)],on=i===selected,shared=key(i)===k
          box(u,v,106,68,on?ink:shared?sand:'#edf2f1')
          label(u,v-13,a+' × '+b,on?'white':shared?rust:grey)
          label(u,v+13,'= '+a*b,on?'white':ink)
          const pick=box(u,v,106,68,'transparent')
          pick.setAttribute('tabindex',0)
          pick.setAttribute('role','button')
          pick.setAttribute('aria-pressed',on)
          pick.setAttribute('aria-label','Y 第 '+r+' 行第 '+c+' 列，'+a+' 乘 '+b+' 等于 '+a*b)
          pick.onclick=()=>{selected=i;update()}
          pick.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick.onclick()}}
        })
        const r=Math.floor(selected/4),c=selected%4
        const reuse=['换行时系数地址不变。','换列时系数地址不变。','换行、换列都读同一个数。'][mode]
        return '位置 ['+r+', '+c+'] 的系数偏移为 '+r+' × '+sr+' + '+c+' × '+sc+' = '+k+'。'+reuse
      })
    }
    if(id==='vector'){
      choose('每条指令',['1 个数','4 个数'])
      range('元素总数 N',512,515,515)
      init('向量化宽度与读写指令数',192,(wide,n)=>{
        const tail=n%4
        ;['读 A','读 B','写 C'].forEach((s,i)=>{
          const y=24+i*43
          label(6,y,s,ink,'start')
          seq(4).forEach(j=>box(wide?196:94+68*j,y,wide?264:60,34,teal))
          seq(4).forEach(j=>label(94+68*j,y,j,'white'))
          label(450,y,wide?'1 条':'4 条',teal,'end')
        })
        label(6,163,'末尾',grey,'start')
        seq(3).forEach(i=>cell(97+65*i,163,58,i<tail?n-tail+i:'—',i<tail?sand:'#eef1ef',rust))
        label(450,163,tail?'另处理 '+tail+' 个数':'整除，无尾项',rust,'end')
        return '上图只统计前四项。假设地址对齐且编译器生成相应宽度的指令，共 '+(wide?3:12)+' 条，传送量仍是 3 × 4 × 4 = 48 B。'+(wide?'全向量可分为 '+Math.floor(n/4)+' 个完整组'+(tail?'，线程 '+Math.floor(n/4)+' 逐个处理余下的 '+tail+' 项。':'。'):'标量读写逐项进行，末尾无需单独处理。')
      })
    }
    if(id==='transpose'){
      range('输入行 r',0,3,1)
      range('输入列 c',0,3,2)
      init('转置前后的线程分工',219,(r,c)=>{
        const x=i=>22+40*i, y=i=>60+39*i, u=i=>318+40*i
        label(82,18,'共享内存',grey)
        label(378,18,'输出 Y',grey)
        const track=`M160 ${y(r)} C218 ${y(r)} 242 ${y(c)} 300 ${y(c)}`
        mark('path',{d:track,stroke:rust,'stroke-width':2,fill:'none'})
        seq(16).forEach(i=>{
          const a=i>>2,b=i%4, on=a===r&&b===c
          cell(x(b),y(a),36,i,on?rust:a===r?pale:'#f2f4f0',on?'white':ink)
          cell(u(a),y(b),36,i,on?rust:b===c?pale:'#f2f4f0',on?'white':ink)
        })
        label(230,18,'→',rust)
        transfer(`M${x(c)} ${y(r)} L${track.slice(1)} L${u(r)} ${y(c)}`,rust)
        return '线程 ('+c+', '+r+') 把 '+(4*r+c)+' 放进共享内存 ['+r+', '+c+']。块内同步后，线程 ('+r+', '+c+') 取出它，写到 Y['+c+', '+r+']。拖动 r，右侧写入位置沿同一行移动。'
      })
    }
    if(id==='pair'){
      choose('配对规则',['相邻两维','前后半区'])
      range('第几对（从 0 起）',0,3,1)
      init('RoPE 的分量布局与成对读取',155,(half,i)=>{
        const a=half?i:i*2, b=half?i+4:a+1, x=j=>34+56*j
        label(5,15,'内存中的 8 个 FP32 分量',grey,'start')
        ;[a,b].forEach((j,k)=>{
          line(x(j),67,175+110*k,110,teal,2,true)
          cell(175+110*k,127,98,'x['+j+']',teal,'white')
        })
        seq(8).forEach(j=>cell(x(j),51,50,j,j===a||j===b?teal:pale,j===a||j===b?'white':ink))
        return '两个地址相差 '+4*(b-a)+' 字节。'+(half?'一次连续读取会取到 x['+(a+1)+']，配对的分量却在 x['+b+']。':'若行首按 8 字节对齐，这一对可以用一次 float2 读取。')+'配对方式由模型约定，不能只为方便读取就改掉。'
      })
    }
    if(id==='tile'){
      choose('分块边长',['1','2','4','8','16'],2)
      init('16 × 16 输出块内的数据复用',231,j=>{
        const s=2**j, count=(16/s)**2, reads=count*2*s*32
        label(102,15,'输出分成 '+count+' 块',grey)
        seq(256).forEach(i=>{
          const r=i>>4,c=i%16
          box(19+11*c,42+11*r,10,10,r<s&&c<s?teal:((r>>j)+(c>>j))%2?'#c6ddd5':pale)
        })
        label(228,41,'逐个输出单独读',grey,'start')
        box(337,69,218,16,sand)
        label(228,95,'16,384 个元素',rust,'start')
        label(228,134,'块内共享输入',grey,'start')
        box(228+109/s,162,218/s,16,teal)
        label(228,191,reads.toLocaleString('en-US')+' 个元素',teal,'start')
        return '深绿色这块有 '+s+' × '+s+' 个输出。A 和 B 各读 '+s+' 行，每行 32 个数，块内每个数用 '+s+' 次。全部 '+count+' 块共读 '+reads+' 个元素。这里只统计输入读取量，所需乘加次数不变。'
      })
    }
    if(id==='barrier'){
      choose('第二轮开始前',['等待第一轮写完','提前读取'])
      init('同步时机对读取结果的影响',212,early=>{
        const xs=[55,173,287,405], right=early?40:120
        xs.forEach((x,i)=>{
          line(x,59,i%2?335:125,102,i%2?grey:teal,2,true)
          label(x,14,'线程 '+i,grey)
        })
        line(125,120,230,180,teal,3,true)
        line(early?173:335,early?59:120,230,180,early?rust:teal,3,true)
        xs.forEach((x,i)=>cell(x,44,91,[26,40,58,80][i],i===1&&early?sand:pale))
        cell(125,113,166,'26 + 58 = 84',pale)
        cell(335,113,166,early?'120 尚未写回':'40 + 80 = 120',early?'#eef1ef':pale)
        cell(230,184,204,'84 + '+right+' = '+(84+right),early?rust:teal,'white')
        return early?'这是一种可能的执行顺序。线程 0 先读到了旧值 40，漏掉了线程 3 贡献的 80。没有同步，结果也可能碰巧正确。':'等到整块线程都完成这一轮写入，线程 0 才能确定读到新值 120。最终平方和是 204。'
      })
    }
    if(id==='cache'){
      range('一行的元素数',1024,8192,4096,1024)
      choose('处理方式',['每遍重读','保留中间值'],1)
      init('Softmax 的输入缓存与读取次数',213,(n,keep)=>{
        const k=n/256
        ;['求最大值','求指数和','归一化'].forEach((s,i)=>{
          const x=78+i*152, local=i>0&&keep
          label(x,16,s,grey)
          line(x,51,x,92,local?teal:rust,2)
          cell(x,51,139,local?(i===1?'用暂存的 x':'用暂存的指数'):'读全局输入',local?pale:sand,local?teal:rust)
          cell(x,100,139,i===0?'比较':i===1?'取指数再加':keep?'除以分母':'求指数再除',pale)
        })
        label(6,146,'每线程暂存整份分片',grey,'start')
        label(454,146,(keep?k:0)+' 个 FP32 数',teal,'end')
        seq(32).forEach(i=>box(13+i*14,181,11,24,i<k&&keep?teal:'#e9eeec'))
        return '256 个线程分一行，共读取 '+(keep?n:3*n)+' 个输入元素，每个元素求 '+(keep?1:2)+' 次指数。'+(keep?'用指数覆盖原值，每线程需 '+4*k+' B 保存这批数。若寄存器放不下，额外读写可能抵消收益。':'最后一遍还要重新求指数。无需完整保留分片，仍需空间存放最大值与分母。')
      })
    }
    if(id==='merge'){
      choose('每个线程保留',['第 1 名','前 2 名'],1)
      init('局部候选数量对全局前两名的影响',213,all=>{
        const winners=all?[0,1]:[0,2]
        const x=[64,173,287,396]
        label(118,17,'线程 0',grey)
        label(342,17,'线程 1',grey)
        winners.forEach((p,i)=>line(x[p],107,147+166*i,157,all||!i?teal:rust,3,true))
        ;[0,2,3,1].forEach((e,i)=>{
          const lost=!all&&i%2
          cell(x[i],54,102,'专家 '+e,lost?'#ecefeb':pale,lost?grey:teal)
          cell(x[i],90,102,[4,4,1,0][i]+' 分',lost?sand:pale)
          line(x[i]-43,90,x[i]+43,90,lost?rust:'transparent',2)
        })
        cell(147,174,149,'第 1 名 · 专家 0',teal,'white')
        cell(313,174,149,'第 2 名 · 专家 '+(all?2:3),all?teal:rust,'white')
        return all?'两位 4 分专家都来自线程 0。同分先选编号小的专家 0，第二轮再拿专家 2 与专家 3 比，4 分胜过 1 分。':'专家 2 在本地排第二，合并之前就被丢了。全局第二名被错选成只有 1 分的专家 3。'
      })
    }
    if(id==='balance'){
      range('分给专家 0 的行数',0,64,33)
      init('行数变化与线程块分配',213,n=>{
        const sizes=[n,64-n], blocks=sizes.map(s=>Math.ceil(s/32)), total=blocks[0]+blocks[1]
        sizes.forEach((s,e)=>{
          const y=56+e*96
          label(6,y-35,'专家 '+e+' · '+s+' 行',ink,'start')
          label(454,y-35,blocks[e]+' 个块',grey,'end')
          seq(64).forEach(i=>box(10+6.7*i+(i>=32?18:0),y,5.5,31,i<s?teal:i<blocks[e]*32?sand:'#eef1ef'))
        })
        label(230,193,'有效行占比   64 / '+total*32+' = '+Number((200/total).toFixed(1))+'%',teal)
        return 'E0 需要 '+blocks[0]+' 个块，E1 需要 '+blocks[1]+' 个块。绿色表示有效行，灰色表示未分配。'+(total===2?'所有已分配的块都刚好装满。':'橙色表示两个尾块中的 '+(total*32-64)+' 个空位。')
      })
    }
    if(id==='fusion'){
      choose('计算方式',['分开执行','融合执行'])
      range('中间向量长度',1024,4096,2048,1024)
      init('门控与上投影的中间结果',201,(fused,n)=>{
        const kib=n*4/1024, c=fused?teal:rust
        ;['门控','上投影'].forEach((s,i)=>{
          const y=49+76*i, v=y
          line(84,y,162,v,c,3,true)
          line(295,v,391,y,c,3,true)
          cell(46,y,86,s)
          cell(228,v,151,fused?'线程内直接用':'全局内存',fused?pale:sand,c)
          label(122,v-24,fused?'':'写 '+kib+' KiB',rust)
          label(334,v-24,fused?'':'读 '+kib+' KiB',rust)
        })
        box(417,87,78,108,teal)
        label(417,87,'激活','white')
        label(230,179,(fused?'中间读写量   '+kib*4+' KiB → 0 KiB':'中间结果的全局读写量   '+kib*4+' KiB'),c)
        return fused?'同一组线程算出两个值就能直接做 SiLU 和乘法，省掉 '+kib*4+' KiB 的中间读写。输入、权重和最终输出仍要读写。':'一条专家路径产生两条 FP32 向量，各占 '+kib+' KiB。每条都写一次、读一次，一共 2 × 2 × '+kib+' = '+4*kib+' KiB。'
      })
    }
    if(id==='01'){
      range('相邻线程的下标差',1,8,1)
      range('起点右移几个数',0,7,0)
      init('8 个线程覆盖的 32 字节区间',204,(step,offset)=>{
        const addresses=seq(8).map(i=>offset+i*step)
        const touched=new Set(addresses.map(a=>a>>3))
        label(6,15,'线程编号',grey,'start')
        label(454,15,'一个小格存一个 FP32 数',grey,'end')
        addresses.forEach((a,i)=>{
          const x=34+i*56, u=13+(a>>3)*56+(a%8)*6
          line(x,62,u,134,i===0?rust:teal,2,true)
          cell(x,46,39,i,i===0?sand:pale)
        })
        seq(8).forEach(i=>{
          box(34+i*56,146,52,28,touched.has(i)?'#cce4db':'#edf0ea')
          label(34+i*56,182,i*32+' B',touched.has(i)?teal:grey)
        })
        addresses.forEach((a,i)=>box(13+(a>>3)*56+(a%8)*6,146,5,24,i===0?rust:teal))
        const n=touched.size
        return '实际要用 32 B。按图中对齐区间计算，需取 '+n+' × 32 = '+32*n+' B，利用率 '+fmt(100/n)+'%。'+(n===1?'把起点右移一个数，看看最后一个线程落在哪里。':'浅绿色里没被深色覆盖的部分也一起取回了。')
      })
    }
    if(id==='02'){
      choose('读取方式',['原布局','补 1 列','补 2 列','补 3 列','同址'])
      init('共享内存 · 不同地址的冲突与同址广播',231,pad=>{
        const same=pad===4,pitch=same?0:4+pad, counts=[0,0,0,0]
        label(7,15,'四个线程读取的字偏移量',grey,'start')
        seq(4).forEach(i=>{
          const a=i*pitch,b=a%4,x=59+i*114,u=59+b*114
          line(x,64,u,139,!same&&b===0?rust:teal,2.5,true)
          cell(x,48,88,a,!same&&b===0?sand:pale)
          if(!same||i===0) counts[b]++
        })
        counts.forEach((n,i)=>{
          const x=59+i*114
          cell(x,155,96,'Bank '+i,n>1?rust:n?teal:'#edf0ea',n?'white':grey)
          label(x,200,n+' 个字',n>1?rust:grey)
        })
        const m=Math.max(...counts)
        if(same) return '四个线程都读偏移量 0。在支持同址广播的硬件上，Bank 0 只需取一个字，一轮就能分发给四个线程。'
        return '字偏移量除以 4 取余数，就得到 Bank 编号。每行占 '+pitch+' 个字，'+(m===1?'请求刚好分开，一轮读完。':'最忙的 Bank 要读 '+m+' 个不同地址。假设每个 Bank 每轮读一个字，至少要 '+m+' 轮。')
      })
    }
    if(id==='swizzle'){
      choose('布局',['原布局','补 1 列','XOR'],2)
      choose('读取逻辑列',['C0','C1','C2','C3'],1)
      init('同一列在共享内存中的位置',268,(mode,col)=>{
        const pitch=mode===1?5:4
        const slot=(r,c)=>mode===2?(c^r):c
        const offsets=seq(4).map(r=>pitch*r+slot(r,col))
        const banks=offsets.map(a=>a%4)
        const hits=seq(4).map(b=>banks.filter(v=>v===b).length)
        const rounds=Math.max(...hits)
        const x=i=>72+i*53
        label(8,17,['原布局','补 1 列','XOR 重排'][mode]+' · 读 C'+col,ink,'start')
        label(452,17,'占用 '+4*pitch+' 个字　·　'+rounds+' 轮',rounds>1?rust:teal,'end')
        line(8,40,452,40,'#d7e2df',1)
        label(19,61,'行',grey)
        seq(5).forEach(i=>label(x(i),61,i<pitch?'列 '+i:'',grey))
        label(347,61,'字偏移',grey)
        label(424,61,'Bank',grey)
        seq(4).forEach(r=>{
          const y=96+r*44
          const color=hits[banks[r]]>1?rust:teal
          label(19,y,r,ink)
          seq(4).forEach(c=>{
            const lit=c===col
            cell(x(slot(r,c)),y,47,'C'+c,lit?color:'#edf2f1',lit?'white':grey)
          })
          cell(x(4),y,47,mode===1?'空':'',mode===1?sand:'transparent',rust)
          cell(347,y,61,offsets[r],pale,ink)
          cell(424,y,52,banks[r],color,'white')
        })
        const example=mode===2?col+' ^ 2 = '+slot(2,col):slot(2,col)
        return '第 2 行读取 C'+col+'。物理列为 '+example+'，字偏移为 2 × '+pitch+' + '+slot(2,col)+' = '+offsets[2]+'，对应 Bank '+banks[2]+'。'
      })
    }
    if(id==='03'){
      range('一起移动 Q 和 K',0,20,2)
      range('K 比 Q 靠后几位',0,18,3)
      init('相对位置与旋转角度差',228,(q,d)=>{
        const xy=(a,r)=>[118+r*Math.cos(a*Math.PI/18),114-r*Math.sin(a*Math.PI/18)]
        point(118,114,94,'#f1f4ef')
        line(12,114,224,114,'#bbcfc4',1)
        line(118,8,118,220,'#bbcfc4',1)
        const arc=seq(33).map(i=>xy(q+d*i/32,49).join(',')).join(' L')
        mark('path',{d:'M'+arc,stroke:'#b87a37','stroke-width':3,fill:'none'})
        ;[q,q+d].forEach((a,i)=>{
          const [x,y]=xy(a,94),c=i?rust:teal
          line(118,114,x,y,c,i?3:5)
          point(x,y,i?4:7,c)
          label(250,39+i*40,(i?'K':'Q')+' 在位置 '+a+' · '+a*10+'°',c,'start')
        })
        label(250,139,'夹角 '+10*d+'°',ink,'start')
        label(250,181,'点积 '+fmt(Math.cos(d*Math.PI/18)),ink,'start')
        return '每前进一位就转 10°。两个单位向量的点积等于 cos('+10*d+'°)。'+(d===0?'两根线完全重合。':'只拖第一条滑杆，观察两根线之间的橙色圆弧。')
      })
    }
    if(id==='04'){
      let selected=1
      range('改动 A 的左上角',-3,6,2)
      init('输出元素与输入行的对应关系',252,a=>{
        const A=[[a,1,3],[3,2,1]],B=[[4,2,1],[5,-1,2]],r=selected>>1,c=selected%2
        const dot=(i,j)=>A[i].reduce((s,v,k)=>s+v*B[j][k],0)
        ;[A,B].forEach((m,t)=>{
          const x=26+163*t
          label(x+43,19,t?'B 的两行':'A 的两行',grey)
          m.forEach((row,i)=>row.forEach((v,k)=>{
            const active=i===(t?c:r)
            cell(x+43*k,56+40*i,40,v,active?(t?sand:pale):'#eff1ed',active?(t?rust:teal):grey)
          }))
        })
        label(393,19,'C = A × Bᵀ')
        seq(4).forEach(i=>{
          const x=365+i%2*55,y=56+40*(i>>1),v=dot(i>>1,i%2)
          cell(x,y,50,v,i===selected?ink:'#e3ebe5',i===selected?'white':ink)
          const b=box(x,y,51,35,'transparent')
          b.setAttribute('tabindex',0)
          b.setAttribute('role','button')
          b.setAttribute('aria-pressed',i===selected)
          b.setAttribute('aria-label','C 第 '+(i>>1)+' 行第 '+i%2+' 列，值为 '+v)
          b.onclick=()=>{selected=i;update()}
          b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();b.onclick()}}
        })
        let sum=0
        A[r].forEach((v,k)=>{
          const x=62+166*k,w=B[c][k]
          label(x-29,153,v,teal)
          label(x,153,'×',grey)
          label(x+29,153,w,rust)
          line(x,172,x,193,'#b6c9be')
          sum+=v*w
          cell(x,213,112,'累加 '+sum,k===2?ink:pale,k===2?'white':ink)
          if(k<2) label(x+83,213,'→',grey)
        })
        return 'C['+r+', '+c+'] = '+sum+'。'+(r===0?'拖动滑杆，C 的第一行会一起变，因为这两个点积都读了 A 的左上角。':'这个点积只用 A 的第二行。拖动滑杆，看看 C 里哪两个数保持不变。')
      })
    }
    if(id==='05'){
      range('改动第一个数',0,9,1)
      choose('追踪哪条线程的贡献',['0','1','2','3'])
      init('四个线程之间的平方和归约',282,(v,lane)=>{
        const a=[v,2,3,4],p=a.map((x,i)=>x*x+(i+5)**2)
        const q=p.map((x,i)=>x+p[i^2]),sum=q[0]+q[1]
        ;['线程','平方和','隔两条加','相邻加'].forEach((s,i)=>label(4,[18,62,158,254][i],s,grey,'start'))
        const x=i=>132+i*90
        ;[2,1].forEach((mask,k)=>{
          for(const lit of [false,true]){
            seq(4).forEach(i=>{
              const y=78+k*96,on=k?i%2===lane%2:i===lane
              ;[i,i^mask].forEach(j=>{
                line(x(i),y,x(j),y+64,on===lit?(on?rust:'#c9d6cf'):'transparent',on?3:1.6,true)
              })
            })
          }
        })
        seq(4).forEach(i=>{
          label(x(i),18,i,grey)
          cell(x(i),62,78,p[i],i===lane?sand:pale)
          cell(x(i),158,78,q[i],i%2===lane%2?sand:pale)
          cell(x(i),254,78,sum,sand)
        })
        return '线程 '+lane+' 先算 '+a[lane]+'² + '+(lane+5)+'² = '+p[lane]+'。沿橙线看，这份贡献先到线程 '+(lane^2)+'，下一轮四条线程都有了整行平方和。均方值是 '+sum+' ÷ 8 = '+sum/8+'。'
      })
    }
    if(id==='06'){
      range('第二段的分数',994,1006,1001)
      init('不同最大值下的分母合并',222,b=>{
        const m=Math.max(1000,b),e=[1000,b].map(s=>Math.exp(s-m)),z=e[0]+e[1]
        label(6,15,'各减各的最大值',grey,'start')
        label(160,15,'取指数',grey)
        label(454,15,'共同减去 '+m,grey,'end')
        e.forEach((v,i)=>{
          const s=i?b:1000,y=58+i*48,color=i?rust:teal
          label(6,y,s+' − '+s,color,'start')
          label(160,y,'e⁰ = 1',color)
          label(207,y,'→',grey)
          box(238+65*v,y,130*v,17,color)
          label(454,y,fmt(v),color,'end')
        })
        const w=440*e[0]/z
        box(10+w/2,163,w,19,teal)
        box(230+w/2,163,440-w,19,rust)
        label(8,201,'第一段 '+(100*e[0]/z).toFixed(1)+'%',teal,'start')
        label(452,201,'第二段 '+(100*e[1]/z).toFixed(1)+'%',rust,'end')
        return '各段单独算，都得到 exp(0) = 1。统一到最大值 '+m+' 后，'+(b===1000?'两项相等，各占一半。':(b>1000?'第一':'第二')+'项缩为 exp(−'+Math.abs(b-1000)+') ≈ '+fmt(Math.min(...e))+'。两项再各除以 '+fmt(z)+'，才得到下方的概率。')
      })
    }

    if(id==='07'){
      choose('输入词元',['微','风'],1)
      init('一行特征进入两个专家，再合成一行',226,t=>{
        const token=moe.tokens[t]
        const y=e=>56+e*46
        const colors=[teal,rust]
        ;[[51,'输入'],[200,'专家与分数'],[315,'权重'],[415,'输出']].forEach(([x,v])=>label(x,14,v,grey))
        const paths=token.routes.map(({e},i)=>{
          const v=y(e)
          const d='M96 125 C123 125 106 '+v+' 140 '+v+' H349 C377 '+v+' 348 125 374 125'
          mark('path',{d,stroke:colors[i],'stroke-width':2.4,fill:'none'})
          return d
        })
        token.scores.forEach((s,e)=>{
          const rank=token.routes.findIndex(r=>r.e===e)
          cell(200,y(e),120,'E'+e+'   ·   '+s+' 分',rank<0?'#edf0ef':rank?sand:pale,rank<0?grey:colors[rank])
        })
        token.routes.forEach(({e,w},i)=>cell(313,y(e),80,w.toFixed(3),colors[i],'white'))
        cell(51,125,90,'['+token.x.join(', ')+']',ink,'white')
        cell(414,125,80,'相加',ink,'white')
        label(51,87,'“'+token.name+'”',teal)
        label(414,166,'一行',grey)
        paths.forEach((d,i)=>transfer(d,colors[i]))
        return '“'+token.name+'”的整行输入同时交给 '+token.routes.map(r=>'E'+r.e).join(' 和 ')+'。'+(t?'两条路径分数相同，各占一半。':'E1 的分数比 E2 高 1，合并时 E1 的结果占约 73.1%。')
      })
    }
    if(id==='08'){
      choose('跟踪词元',['微','风'],1)
      choose('行的顺序',['按词元','按专家'],1)
      init('分发 · 每条路径保留自己的词元和权重',236,(t,sorted)=>{
        const rows=sorted?moe.grouped:moe.byToken
        ;[[48,'原输入'],[178,'行号'],[251,'专家'],[329,'特征'],[419,'权重']].forEach(([x,v])=>label(x,14,v,grey))
        const moving=[]
        moe.byToken.forEach(route=>{
          const {token,e,w}=route, row=rows.indexOf(route), lit=token===t
          const y=55+row*49, v=80+token*98
          const path=mark('path',{d:'M93 '+v+' C132 '+v+' 117 '+y+' 151 '+y,stroke:lit?teal:'#cdd9d5','stroke-width':lit?2.6:1.5,fill:'none'})
          if(lit) moving.push(path)
          cell(178,y,52,row,lit?teal:'#eef2f1',lit?'white':grey)
          cell(251,y,58,'E'+e,lit?pale:'#eef2f1',lit?ink:grey)
          cell(329,y,87,'['+moe.tokens[token].x.join(', ')+']',lit?pale:'#eef2f1',lit?ink:grey)
          cell(419,y,74,w.toFixed(3),lit?sand:'#eef2f1',lit?rust:grey)
        })
        moe.tokens.forEach(({x,name},i)=>{
          label(48,49+98*i,'“'+name+'”',i===t?teal:grey)
          cell(48,80+98*i,90,'['+x.join(', ')+']',i===t?pale:'#eef2f1',i===t?ink:grey)
        })
        moving.forEach(p=>transfer(p.getAttribute('d'),teal))
        const selected=moe.tokens[t].routes.map(route=>rows.indexOf(route))
        return '“'+moe.tokens[t].name+'”在第 '+selected.join('、')+' 行。'+(sorted?'E2 的两行现已相邻，可以一起计算。两条路由的权重仍各自跟随原来的词元。':'同一词元的两条路径相邻。E2 收到的两行分别在第 1 和第 3 行。')
      })
    }
    if(id==='combine'){
      range('E0 的路由权重',0,1,0.5,0.05)
      init('合并 · 调整两条路径所占的比例',228,w=>{
        const alpha=[w,1-w]
        const values=moe.tokens[1].routes.map(r=>r.result)
        const result=[0,0]
        const vector=pair=>'['+pair.map(v=>v.toFixed(3)).join(', ')+']'
        label(120,16,'专家输出',grey)
        label(239,16,'权重',grey)
        label(371,16,'加权结果',grey)
        values.forEach((pair,i)=>{
          const y=58+i*50, c=i?rust:teal, weight=alpha[i]
          const contribution=pair.map((value,j)=>{
            result[j]+=value*weight
            return value*weight
          })
          label(22,y,i?'E2':'E0',c)
          cell(117,y,152,vector(pair),i?sand:pale,c)
          label(239,y,'× '+weight.toFixed(2),c)
          cell(371,y,160,vector(contribution),i?sand:pale,c)
        })
        line(11,142,449,142,'#c7d8d3',1.5)
        label(10,177,'“风”的输出',ink,'start')
        box(195,177,134,12,rust)
        box(128+67*w,177,134*w,12,teal)
        cell(371,177,160,vector(result),ink,'white')
        return (w===0.5?'原始路由中两条路径各占一半。':'固定两个专家的输出，只改变合并比例。')+'第一个分量为 '+w.toFixed(2)+' × '+values[0][0].toFixed(3)+' + '+(1-w).toFixed(2)+' × '+values[1][0].toFixed(3)+' ≈ '+result[0].toFixed(3)+'。'
      })
    }
    if(id==='09'){
      const {offsets,starts,groups,sizes,grouped}=moe
      const rows=grouped.map(({e},i)=>starts[e]+i-offsets[e])
      rows.push(rows[rows.length-1]+1)
      const expertOf=row=>groups[Math.floor(row/128)]
      choose('填充后的行号',rows,3)
      init('同一条路径在输入和权重表中的位置',260,j=>{
        const row=rows[j],e=expertOf(row),local=row-starts[e]
        const valid=local<sizes[e],raw=valid?offsets[e]+local:-1
        label(69,17,'输入 / 输出行',grey)
        label(225,17,'组内位置',grey)
        label(390,17,'路由权重表',grey)
        const y=58+j*43, to=58+raw*43
        line(129,y,171,142,teal,3)
        line(279,142,327,to,valid?rust:'transparent',3)
        rows.forEach((r,i)=>{
          const id=expertOf(r),active=r-starts[id]<sizes[id]
          cell(69,58+i*43,118,r+' · '+(active?'E'+id:'填充'),i===j?teal:'#eff3f1',i===j?'white':grey)
        })
        label(225,94,'专家 '+e,teal)
        cell(225,142,108,row+' − '+starts[e],pale)
        label(225,187,'= '+local,teal)
        grouped.forEach(({w},i)=>cell(390,58+i*43,122,'['+i+']   '+w.toFixed(3),raw===i?sand:'#eff3f1',raw===i?rust:grey))
        label(390,230,valid?'':'跳过读取',rust)
        return valid?'“'+moe.tokens[grouped[raw].token].name+'”走 E'+e+' 这条路径。权重下标为 '+offsets[e]+' + '+local+' = '+raw+'，结果写回第 '+row+' 行。':'E'+e+' 只有 '+sizes[e]+' 行有效数据。组内下标 '+local+' 已越界，先清零输出第 '+row+' 行，不读权重表。'
      })
    }
  }
  document.querySelectorAll('figure[data-lesson]').forEach(diagram)
  function revealImplementation(){
    if(location.hash!=='#reuse') return
    const anchor=document.getElementById('reuse')
    const panel=anchor?.closest('details')
    if(panel){
      panel.open=true
      anchor.scrollIntoView()
    }
  }
  addEventListener('hashchange',revealImplementation)
  revealImplementation()
})()
;(function () {
  function roof(plot) {
    plot.innerHTML = `<div class="perf-heading"><span>性能上限 · GFLOP/s</span><strong></strong></div>
      <div class="perf-chart">
        <svg viewBox="0 0 120 80" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 0H120 M0 40H120 M80 0V80" stroke="#c6d3d1" stroke-dasharray="3 4" vector-effect="non-scaling-stroke" fill="none"/>
          <path d="M0 80L80 0H120" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke" fill="none"/>
        </svg>
        <span class="perf-slope">带宽限制</span><span class="perf-flat">算力限制</span>
        <span class="perf-y" style="top:0">800</span><span class="perf-y" style="top:50%">400</span>
        ${[0,4,8,12].map(x=>`<span class="perf-x" style="left:${100*x/12}%">${x}</span>`).join('')}
        <div class="perf-guide"></div>
      </div><div class="perf-unit">算术强度 · FLOP/字节</div>`
    const point = plot.querySelector('.perf-guide')
    const label = plot.querySelector('strong')
    return value => {
      const x = value/12, y = Math.min(800,x*100)
      point.style.left = (100*x/12)+'%'
      point.style.bottom = (y/8)+'%'
      const show = v => +v.toFixed(2)
      label.textContent = (value===1?'1/12':show(x))+' → '+show(y)
      return (value===1?'逐元素乘法，':'')+show(x)+' FLOP/字节，性能上限 '+show(y)+' GFLOP/s'
    }
  }

  function timeline(plot, pipe, end) {
    const pct = t => (100*t/end)+'%'
    const ticks = pipe ? [0,7,14,19,28] : [0,5,10,15]
    function row(label, starts, duration, first, step, color) {
      return `<div class="perf-row"><span>${label}</span><div class="perf-track">`+
        starts.map((t,i)=>`<div class="perf-bar ${color}" style="left:${pct(t)};width:${pct(duration)}" data-start="${t}" data-length="${duration}">${first+i*step}</div>`).join('')+'</div></div>'
    }
    function pair(name,total,reads,writes) {
      return `<div class="perf-heading">${name}<strong>${total} 微秒</strong></div>`+
        row('读取',reads,3,1,1,'read')+row('计算',writes,4,1,1,'work')
    }
    plot.innerHTML = (pipe ?
      pair('依次读、算',28,[0,7,14,21],[3,10,17,24])+pair('双缓冲',19,[0,3,7,11],[3,7,11,15]) :
      '<div class="perf-heading">同时最多运行 4 个块<strong></strong></div>'+
      [1,2,3,4].map(i=>row('位置 '+i,i===1?[0,5,10]:[0,5],5,i,4,'work')).join(''))+
      `<div class="perf-axis"><span>微秒</span><div>${ticks.map(t=>`<span style="left:${pct(t)}">${t}</span>`).join('')}</div></div>`
    const bars = [...plot.querySelectorAll('.perf-bar')]
    const label = plot.querySelector('strong')
    return time=>{
      plot.style.setProperty('--now',pct(time))
      for (const bar of bars) {
        const done = (time-Number(bar.dataset.start))/Number(bar.dataset.length)
        bar.style.setProperty('--done', (100*Math.min(1,Math.max(0,done)))+'%')
      }
      if (!pipe) label.textContent = '已完成 '+(time>=15?9:Math.floor(time/5)*4)+' / 9'
      return time.toFixed(1)+' 微秒'
    }
  }

  document.querySelectorAll('figure[data-model]').forEach(fig=>{
    const kind=fig.dataset.model, chart=kind==='roof', pipe=kind==='pipe'
    const min=chart?1:0, max=chart?144:pipe?28:15
    fig.insertAdjacentHTML('afterbegin',`<div class="perf-plot"></div>
      <div class="perf-controls">
        <button type="button">播放</button>
        <input type="range" min="${min}" max="${max}" step="${chart?1:0.1}" value="${min}" aria-label="${chart?'算术强度':'经过的时间'}">
        <output></output>
      </div>`)
    const plot=fig.querySelector('.perf-plot'), button=fig.querySelector('button')
    const slider=fig.querySelector('input'), output=fig.querySelector('output')
    const draw=chart?roof(plot):timeline(plot,pipe,max)
    let frame=0, started=false
    function paint(value) {
      slider.value=value
      const v=slider.valueAsNumber
      slider.setAttribute('aria-valuetext',draw(v))
      output.textContent=chart?(v===1?'1/12':String(+(v/12).toFixed(2))):v.toFixed(1)+' µs'
    }
    function pause() {
      cancelAnimationFrame(frame)
      frame=0
      button.textContent=slider.valueAsNumber===max?'重播':'播放'
    }
    function play() {
      started=true
      const start=performance.now(), from=slider.valueAsNumber===max?min:slider.valueAsNumber
      function step(now) {
        const value=from+(max-min)*Math.max(0,now-start)/(chart?8500:pipe?11200:7500)
        paint(Math.min(max,value))
        if (value>=max) pause()
        else frame=requestAnimationFrame(step)
      }
      button.textContent='暂停'
      frame=requestAnimationFrame(step)
    }
    button.onclick=()=>frame?pause():play()
    slider.oninput=()=>{started=true;pause();paint(slider.valueAsNumber)}
    paint(min)
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry])=>{
        if (!entry.isIntersecting) pause()
        else if (!started && entry.intersectionRatio>=0.6 && !matchMedia('(prefers-reduced-motion: reduce)').matches) play()
      },{threshold:[0,0.6]}).observe(fig)
    }
  })
})()
