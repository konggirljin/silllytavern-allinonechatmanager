const WIDTH=900, HEIGHT=1200;
const themes = {
    paper: {background:'#f5eee2', ink:'#292b25', accent:'#ad6548', soft:'#e4d2b9'},
    olive: {background:'#e6ead9', ink:'#283d31', accent:'#5a765b', soft:'#bac9ac'},
    night: {background:'#222d3d', ink:'#f6ebdb', accent:'#e8b98b', soft:'#435468'},
    peach: {background:'#f3d9cb', ink:'#603b34', accent:'#ac6555', soft:'#e2ad9b'},
    ink: {background:'#303a34', ink:'#f7f0de', accent:'#dfb77b', soft:'#516052'},
};
const sans='"Microsoft YaHei UI","PingFang SC",Arial,sans-serif';
const serif='Georgia,"Songti SC","Noto Serif SC",serif';

function drawCard(canvas, slide, getPhoto) {
    const theme=themes[slide.theme] || themes.paper;
    const ctx=canvas.getContext('2d');
    const {background,ink,accent,soft}=theme;
    ctx.fillStyle=background;
    ctx.fillRect(0,0,WIDTH,HEIGHT);
    function text(value,x,y,size,{weight=500,color=ink,font=sans,width=WIDTH-x-60,align='left'}={}) {
        const content=String(value ?? '');
        ctx.font=weight+' '+size+'px '+font;
        const measured=ctx.measureText(content).width;
        if (measured>width) ctx.font=weight+' '+Math.max(12,size*width/measured)+'px '+font;
        ctx.fillStyle=color;
        ctx.textAlign=align;
        ctx.textBaseline='alphabetic';
        ctx.fillText(content,x,y);
        ctx.textAlign='left';
    }
    function rect(x,y,w,h,fill,radius=0) {
        ctx.fillStyle=fill;
        if (radius && typeof ctx.roundRect==='function') {
            ctx.beginPath();
            ctx.roundRect(x,y,w,h,radius);
            ctx.fill();
        } else ctx.fillRect(x,y,w,h);
    }
    function photo(ref,x,y,w,h,full=false) {
        const image=getPhoto(ref,full);
        rect(x,y,w,h,soft,4);
        if (image?.naturalWidth && image.naturalHeight) {
            const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight);
            const sw=w/scale, sh=h/scale;
            ctx.drawImage(image,(image.naturalWidth-sw)/2,(image.naturalHeight-sh)*(full ? .3 : .5),sw,sh,x,y,w,h);
        } else {
            text(String(ref?.name || '?').slice(0,1),x+w/2,y+h*.62,Math.min(w,h)*.45,{font:serif,color:accent,width:w*.8,align:'center'});
        }
    }
    function footer() {
        rect(60,1090,780,2,accent);
        text(slide.note,60,1151,28,{color:ink,width:780});
    }
    function heading() {
        text(slide.title,60,119,54,{weight:700,width:780});
    }
    function drawMetricArt() {
        if (slide.motif==='clock') {
            const cx=450,cy=785,r=210;
            for(let hour=0;hour<24;hour++) {
                const angle=hour*Math.PI/12-Math.PI/2;
                ctx.beginPath();
                ctx.arc(cx,cy,r,angle-.081,angle+.081);
                ctx.strokeStyle=hour===slide.hour ? accent : soft;
                ctx.lineWidth=hour===slide.hour ? 42 : 24;
                ctx.lineCap='round';ctx.stroke();
            }
            text(String(slide.hour).padStart(2,'0'),cx,cy+45,128,{font:serif,weight:700,width:240,align:'center'});
        } else if (slide.motif==='calendar') {
            const total=Math.min(35,slide.amount || 0);
            for(let day=0;day<35;day++) {
                const x=135+(day%7)*92,y=600+Math.floor(day/7)*86;
                rect(x,y,68,64,day<total?accent:soft,12);
            }
        } else if (slide.motif==='books') {
            // Three book spines form an editorial illustration of the recorded text.
            for (const [x,y,w,h,color] of [[104,630,190,390,accent],[304,702,212,318,soft],[526,580,220,440,ink]]) {
                rect(x,y,w,h,color,12);
                rect(x+20,y+28,w-40,4,background);
                rect(x+20,y+h-38,w-40,4,background);
                rect(x+20,y+42,4,h-90,background);
            }
        } else {
            // Overlapping message panels echo the structure of a conversation.
            rect(100,594,620,155,soft,22);
            rect(175,770,625,155,accent,22);
            for(const [x,y,w,color] of [[130,645,440,ink],[130,681,310,ink],[204,821,450,background],[204,857,330,background]]) {
                rect(x,y,w,7,color,3);
            }
        }
    }
    if (slide.layout==='portrait') {
        // A full-size rectangular photograph gives the character its own cover.
        photo(slide.ref,30,30,840,650,true);
        rect(60,716,100,5,accent);
        text(slide.title,60,784,38,{weight:650});
        text(slide.value,60,892,106,{weight:750,width:780,font:serif});
        text(slide.unit,60,960,48,{weight:650,color:accent,width:780});
        text(slide.detail,60,1023,31,{width:780});
        footer();
    } else if (slide.layout==='ranking') {
        heading();
        text(slide.value,60,185,36,{color:accent,weight:700});
        const entries=slide.entries;
        const rowHeight=entries.length>3?150:238;
        const imageSize=entries.length>3?98:168;
        entries.forEach((entry,i)=>{
            const y=235+i*rowHeight;
            rect(60,y+rowHeight-18,780,2,soft);
            text(String(i+1).padStart(2,'0'),60,y+58,44,{font:serif,color:accent,weight:700,width:70});
            photo(entry.ref,145,y+5,imageSize,imageSize);
            const nameX=145+imageSize+25;
            text(entry.ref.name,nameX,y+43,38,{weight:700,width:840-nameX});
            text(entry.label,nameX,y+86,30,{width:840-nameX,color:accent,weight:650});
            const barWidth=840-nameX;
            rect(nameX,y+105,barWidth,10,soft,5);
            rect(nameX,y+105,barWidth*entry.ratio,10,accent,5);
        });
        footer();
    } else if (slide.layout==='summary') {
        heading();
        text(slide.detail,60,179,31,{color:accent,weight:600});
        slide.metrics.forEach(([label,value],index)=>{
            const x=60+(index%2)*398;
            const y=250+Math.floor(index/2)*370;
            rect(x,y,382,345,index===0?accent:soft,18);
            const color=index===0?background:ink;
            text(label,x+26,y+69,32,{color,weight:600,width:330});
            text(value,x+26,y+205,82,{color,font:serif,weight:700,width:330});
        });
        footer();
    } else {
        heading();
        rect(60,166,110,5,accent);
        text(slide.value,53,365,176,{font:serif,weight:700,width:795});
        text(slide.unit,60,451,56,{color:accent,weight:700});
        text(slide.detail,60,516,34,{weight:500});
        drawMetricArt();
        footer();
    }
    canvas.setAttribute('aria-label',[slide.title,slide.value,slide.unit,slide.detail].filter(Boolean).join('，'));
}

export function renderRecap(container, report, ui) {
    const {element,button,download,numberFormat,avatarFor,photoFor=avatarFor,selectedOwner}=ui;
    const fmt=number=>numberFormat.format(number);
    const wordUnits=number=>number>=10000 ? [(number/10000).toFixed(1),'万字'] : [fmt(number),'字'];
    const bestWords=[...report.owners].sort((a,b)=>b.words-a.words)[0];
    const bestDays=[...report.owners].sort((a,b)=>b.days-a.days)[0];
    const [words,wordUnit]=wordUnits(report.words);
    const [bestValue,bestUnit]=wordUnits(bestWords.words);
    const wordSlide={layout:'metric',theme:'paper',motif:'books',title:'你的故事已经写了',value:words,unit:wordUnit,detail:'约 '+(report.words/100000).toFixed(1)+' 本十万字小说',note:'一字一句，都是属于你的故事。'};
    const longestSlide={layout:'metric',theme:'olive',title:'最长的一次聊天',value:fmt(report.longest.floors),unit:'楼',detail:report.longest.ref.name,note:'下一楼，永远还有新的故事。'};
    const habits=[];
    if (report.longestStreak) habits.push({layout:'metric',theme:'peach',motif:'calendar',amount:report.longestStreak,title:'连续聊天的最高纪录',value:fmt(report.longestStreak),unit:'天',detail:'连续活跃天数',note:'把喜欢变成日常。'});
    if (report.mostActiveHour !== null) {
        const hour=report.mostActiveHour;
        const time=h=>String(h).padStart(2,'0')+':00';
        habits.push({layout:'metric',theme:'night',motif:'clock',hour,title:'你最常出现的时段',value:time(hour),unit:'— '+time((hour+1)%24),detail:'聊天高峰时段',note:'故事总有最热闹的时间。'});
    }
    const ranked=[...report.owners].sort((a,b)=>b.words-a.words);
    const summaryMetrics=[['聊天字数',words+' '+wordUnit],['总楼层',fmt(report.floors)],['聊天存档',fmt(report.chats)],['聊天对象',fmt(report.owners.length)]];
    let slides;
    if (selectedOwner) {
        const character=ranked[0];
        summaryMetrics[3]=['相伴天数',character.days?fmt(character.days):'—'];
        slides=[
            {layout:'portrait',theme:'paper',title:'与你相伴的故事',value:character.ref.name,unit:'共 '+fmt(report.floors)+' 楼',detail:fmt(report.chats)+' 个聊天存档',note:'每一段对话都值得珍藏。',ref:character.ref},
            wordSlide,
            {...longestSlide,detail:'你们最长的一份聊天存档'},
            ...(character.days ? [{layout:'metric',theme:'ink',title:'从相遇到今天',value:fmt(character.days),unit:'天',detail:'相伴的日子',note:'时间记得每一次重逢。'}] : []),
            ...habits,
            {layout:'summary',theme:'peach',title:'我们的聊天小结',detail:character.ref.name,metrics:summaryMetrics,note:'属于你们的故事，未完待续。'}
        ];
    } else {
        slides=[
            wordSlide,
            {layout:'portrait',theme:'night',title:'聊天字数第一名',value:bestWords.ref.name,unit:bestValue+' '+bestUnit,detail:'最聊得来的人',note:'有些话题，总也聊不完。',ref:bestWords.ref},
            longestSlide,
            ...(bestDays.days?[{layout:'portrait',theme:'olive',title:'相伴最久的角色',value:bestDays.ref.name,unit:fmt(bestDays.days)+' 天',detail:'相遇以来的日子',note:'时间记得每一次重逢。',ref:bestDays.ref}]:[]),
            ...habits
        ];
        for (const size of [3,5]) {
            if (ranked.length < 2 || (size===5 && ranked.length<=3)) continue;
            slides.push({layout:'ranking',theme:size===3?'paper':'ink',title:'聊天字数排行榜',value:'TOP '+Math.min(size,ranked.length),detail:'按聊天字数排序',entries:ranked.slice(0,size).map(item=>({ref:item.ref,label:wordUnits(item.words).join(' '),ratio:bestWords.words?item.words/bestWords.words:0})),note:'每个名字都有一段故事。'});
        }
        slides.push({layout:'summary',theme:'peach',title:'你的聊天故事',detail:'全部聊天记录',metrics:summaryMetrics,note:'这些故事，都属于你。'});
    }
    const totals=element('div','cam-totals');
    for (const [value,label] of [[words+' '+wordUnit,'总聊天字数'],[fmt(report.floors),'总楼层'],[fmt(report.chats),'聊天存档'],[report.owners.length,'聊天对象']]) {
        const metric=element('div','cam-metric');
        metric.append(element('strong','',value),element('span','',label));totals.append(metric);
    }
    const layout=element('div','cam-recap-layout');
    const deck=element('div','cam-deck');
    const canvas=element('canvas','cam-recap-canvas');
    canvas.width=WIDTH;canvas.height=HEIGHT;canvas.setAttribute('role','img');
    const navigation=element('div','cam-recap-nav');
    const progress=element('div','cam-recap-progress');
    let index=0;
    const portraits=new Map();
    const previous=button('‹',()=>{index=Math.max(0,index-1);update();});
    previous.setAttribute('aria-label','上一页');
    const next=button('›',()=>{index=Math.min(slides.length-1,index+1);update();});
    next.setAttribute('aria-label','下一页');
    navigation.append(previous,progress,next);
    const save=button('保存分享图',()=>{
        const page=index+1;
        try {
            canvas.toBlob(blob=>{
                if (blob) download(blob,'聊天回顾-'+page+'.png');
            },'image/png');
        } catch {
            globalThis.toastr?.error?.('无法保存分享图');
        }
    });
    deck.append(navigation,canvas,save);
    const photoKey=(ref,full)=>JSON.stringify([ref?.kind,ref?.owner,Boolean(full)]);
    function getPhoto(ref,full) { return portraits.get(photoKey(ref,full)); }
    function drawCurrent() { drawCard(canvas,slides[index],getPhoto); }
    function loadPhoto(ref,full=false) {
        const key=photoKey(ref,full);
        if (portraits.has(key)) return;
        portraits.set(key,null);
        const url=full?photoFor(ref):avatarFor(ref);
        if(!url) return;
        const image=new Image();
        image.crossOrigin='anonymous';
        image.onload=()=>{
            portraits.set(key,image);
            if (canvas.isConnected) drawCurrent();
        };
        image.onerror=()=>{
            const fallback=full?avatarFor(ref):'';
            if (fallback && fallback!==url) {
                image.onerror=null;
                image.src=fallback;
            }
        };
        image.src=url;
    }
    function update() {
        const slide=slides[index];
        if (slide.layout==='portrait') loadPhoto(slide.ref,true);
        if (slide.entries) for (const entry of slide.entries) loadPhoto(entry.ref);
        drawCurrent();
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
