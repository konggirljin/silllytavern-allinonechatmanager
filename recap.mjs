const palettes = [
    ['#22223b','#f8e9cd','#f49e7f'], ['#cbe48a','#25362b','#6f8e55'],
    ['#f6bcac','#512e37','#ce5665'], ['#393e6b','#f0edff','#cab2f1'],
    ['#e9d4fd','#443458','#a97fce'], ['#17293e','#ebf5f3','#8edac9']
];

function drawCard(canvas, slide, index, count, portrait) {
    const [background, ink, accent] = palettes[index % palettes.length];
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = background;
    ctx.fillRect(0,0,840,960);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,535,840,330);
    ctx.clip();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 19;
    if (index % 3 === 0) {
        for (let i=0;i<9;i++) {
            ctx.beginPath();
            ctx.moveTo(-150+i*70,900);
            ctx.lineTo(310+i*70,600+i*12);
            ctx.lineTo(740+i*70,870+i*12);
            ctx.stroke();
        }
    } else if (index % 3 === 1) {
        for (let i=0;i<18;i++) {
            const angle=i*Math.PI/9;
            ctx.beginPath();
            ctx.moveTo(510+Math.cos(angle)*120,810+Math.sin(angle)*120);
            ctx.lineTo(510+Math.cos(angle)*540,810+Math.sin(angle)*540);
            ctx.stroke();
        }
    } else {
        for (let radius=85;radius<600;radius+=66) {
            ctx.beginPath();
            ctx.ellipse(580,805,radius,radius*.6,-.48,0,Math.PI*2);
            ctx.stroke();
        }
    }
    ctx.restore();
    if (portrait) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(640,700,150,0,Math.PI*2);
        ctx.clip();
        const scale=Math.max(300/portrait.naturalWidth,300/portrait.naturalHeight);
        ctx.drawImage(portrait,490,550,portrait.naturalWidth*scale,portrait.naturalHeight*scale);
        ctx.restore();
    }
    function write(text,x,y,size,weight=500,maxWidth=728) {
        ctx.fillStyle=ink;
        ctx.font=weight+' '+size+'px "Microsoft YaHei UI", "PingFang SC", sans-serif';
        ctx.fillText(text,x,y,maxWidth);
    }
    write(slide.title,56,100,42,650);
    write(slide.value,48,260,132,800);
    write(slide.unit,56,332,49,650);
    write(slide.detail,56,402,32,600);
    if (slide.lines) slide.lines.forEach((line,i)=>write(line,56,485+i*72,35,650,470));
    write(slide.note,56,904,28,550);
    write(String(index+1).padStart(2,'0')+' / '+String(count).padStart(2,'0'),690,944,20,550);
    canvas.setAttribute('aria-label',[slide.title,slide.value,slide.unit,slide.detail].join('，'));
}

export function renderRecap(container, report, ui) {
    const {element,button,download,numberFormat,avatarFor,selectedOwner}=ui;
    const fmt=number=>numberFormat.format(number);
    const wordUnits=number=>number>=10000 ? [(number/10000).toFixed(1),'万字'] : [fmt(number),'字'];
    const bestWords=[...report.owners].sort((a,b)=>b.words-a.words)[0];
    const bestDays=[...report.owners].sort((a,b)=>b.days-a.days)[0];
    const [words,wordUnit]=wordUnits(report.words);
    const [bestValue,bestUnit]=wordUnits(bestWords.words);
    let slides=[
        {title:'你的故事，已经写了',value:words,unit:wordUnit,detail:'约 '+(report.words/100000).toFixed(1)+' 本十万字小说',note:'一字一句，都是属于你的故事。'},
        {title:'最聊得来的人',value:bestWords.ref.name,unit:bestValue+' '+bestUnit,detail:'聊天字数第一名',note:'有些话题，总也聊不完。',ref:bestWords.ref},
        {title:'最长的一次聊天',value:fmt(report.longest.floors),unit:'楼',detail:report.longest.ref.name,note:'下一楼，永远还有新的故事。',ref:report.longest.ref},
    ];
    if (bestDays.days) slides.push({title:'相伴最久的角色',value:bestDays.ref.name,unit:fmt(bestDays.days)+' 天',detail:'相遇以来的日子',note:'时间记得每一次重逢。',ref:bestDays.ref});
    if (report.longestStreak) slides.push({title:'连续聊天的最高纪录',value:fmt(report.longestStreak),unit:'天',detail:'每天都有新的故事',note:'把喜欢变成日常。'});
    if (report.mostActiveHour !== null) {
        const hour=report.mostActiveHour;
        const time=h=>String(h).padStart(2,'0')+':00';
        slides.push({title:'你最常出现的时段',value:time(hour),unit:'— '+time((hour+1)%24),detail:'聊天高峰时段',note:'故事总有最热闹的时间。'});
    }
    const ranked=[...report.owners].sort((a,b)=>b.words-a.words);
    if (selectedOwner) {
        const character=ranked[0];
        slides=[
            {title:'你和 '+character.ref.name+' 的故事',value:words,unit:wordUnit,detail:'共 '+fmt(report.floors)+' 楼 · '+fmt(report.chats)+' 个聊天',note:'每一段对话都值得珍藏。',ref:character.ref},
            {title:'最长的一次聊天',value:fmt(report.longest.floors),unit:'楼',detail:'你们的故事还在继续',note:'下一楼，又会发生什么？',ref:character.ref},
            ...(character.days ? [{title:'从相遇到今天',value:fmt(character.days),unit:'天',detail:'相伴的日子',note:'时间记得每一次重逢。',ref:character.ref}] : []),
            ...slides.filter(slide=>slide.title==='连续聊天的最高纪录'||slide.title==='你最常出现的时段'),
            {title:'我们的聊天小结',value:fmt(report.floors),unit:'楼故事',detail:words+' '+wordUnit+' · '+fmt(report.chats)+' 个聊天',note:'属于你们的故事，未完待续。',ref:character.ref}
        ];
    } else {
        for (const size of [3,5]) {
            if (ranked.length < 2) continue;
            slides.push({title:'聊天字数排行榜',value:'TOP '+Math.min(size,ranked.length),unit:'最常聊天的角色',detail:'按聊天字数排序',lines:ranked.slice(0,size).map((item,i)=>(i+1)+'. '+item.ref.name+'  '+wordUnits(item.words).join(' ')),note:'每个名字都有一段故事。',ref:ranked[0].ref});
        }
        slides.push({title:'你的聊天故事',value:words,unit:wordUnit,detail:fmt(report.floors)+' 楼 · '+fmt(report.chats)+' 个聊天',lines:['聊天对象  '+fmt(report.owners.length),'最长聊天  '+fmt(report.longest.floors)+' 楼'],note:'这些故事，都属于你。'});
    }
    const totals=element('div','cam-totals');
    for (const [value,label] of [[words+' '+wordUnit,'总聊天字数'],[fmt(report.floors),'总楼层'],[fmt(report.chats),'聊天存档'],[report.owners.length,'聊天对象']]) {
        const metric=element('div','cam-metric');
        metric.append(element('strong','',value),element('span','',label));totals.append(metric);
    }
    const layout=element('div','cam-recap-layout');
    const deck=element('div','cam-deck');
    const canvas=element('canvas','cam-recap-canvas');
    canvas.width=840;canvas.height=960;canvas.setAttribute('role','img');
    const navigation=element('div','cam-recap-nav');
    const progress=element('div','cam-recap-progress');
    let index=0;
    const portraits=new Map();
    const previous=button('‹',()=>{index=Math.max(0,index-1);update();});
    previous.setAttribute('aria-label','上一页');
    const next=button('›',()=>{index=Math.min(slides.length-1,index+1);update();});
    next.setAttribute('aria-label','下一页');
    navigation.append(previous,progress,next);
    const save=button('保存分享图',()=>canvas.toBlob(blob=>{
        if (blob) download(blob,'聊天回顾-'+(index+1)+'.png');
    },'image/png'));
    deck.append(navigation,canvas,save);
    function update() {
        const slide=slides[index];
        const url=slide.ref ? avatarFor(slide.ref) : '';
        drawCard(canvas,slide,index,slides.length,portraits.get(url));
        if (url && !portraits.has(url)) {
            portraits.set(url,null);
            const image=new Image();
            image.onload=()=>{portraits.set(url,image); if (slides[index]===slide) drawCard(canvas,slide,index,slides.length,image);};
            image.src=url;
        }
        previous.disabled=index===0;next.disabled=index===slides.length-1;
        progress.replaceChildren(...slides.map((slide,position)=>{
            const tab=button('',()=>{index=position;update();},'cam-recap-step'+(position===index?' active':''));
            tab.setAttribute('aria-label',slide.title);tab.setAttribute('aria-current',position===index?'step':'false');return tab;
        }));
    }
    update();
    const rankings=element('section','cam-ranking');
    const selector=element('select','cam-input');
    for (const [key,label] of [['words','总字数'],['floors','总楼层'],['longest','最长聊天'],['days','相伴天数']]) {
        const option=element('option','',label);option.value=key;selector.append(option);
    }
    const head=element('div','cam-rank-head');
    head.append(element('h3','','角色排行榜'),selector);
    const rows=element('div','cam-rank-rows');
    rankings.append(head,rows);
    function updateRanking() {
        const key=selector.value;
        const entries=[...report.owners].sort((a,b)=>b[key]-a[key]);
        rows.replaceChildren(...entries.map((entry,position)=>{
            const row=element('div','cam-rank-row');
            const line=element('div','cam-rank-line');
            const value=key==='words' ? wordUnits(entry.words).join(' ') : fmt(entry[key])+(key==='days'?' 天':' 楼');
            const avatar=element('img','cam-rank-avatar');
            avatar.alt='';avatar.loading='lazy';
            const url=avatarFor(entry.ref);if(url)avatar.src=url;
            line.append(element('span','cam-rank-position',position+1),avatar,element('span','cam-rank-name',entry.ref.name),element('strong','',value));
            const track=element('div','cam-rank-track');
            const bar=element('div','cam-rank-bar');
            bar.style.width=(entries[0][key]?entry[key]/entries[0][key]*100:0)+'%';
            track.append(bar);row.append(line,track);return row;
        }));
    }
    selector.addEventListener('change',updateRanking);
    updateRanking();
    layout.append(deck);
    if (!selectedOwner) layout.append(rankings);
    container.append(totals,layout);
}
