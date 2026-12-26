const WIDTH=900, HEIGHT=1600;
const themes = {
    paper: {background:'#ffb4cf', ink:'#33143e', accent:'#eb205f', soft:'#f6f773'},
    olive: {background:'#dcfb74', ink:'#242345', accent:'#ff638a', soft:'#8964f6'},
    night: {background:'#25153e', ink:'#fff3e4', accent:'#ff70b7', soft:'#b6a2ff'},
    peach: {background:'#ff6b87', ink:'#361c48', accent:'#fff5cd', soft:'#9b70ff'},
    ink: {background:'#5831c7', ink:'#fff5d6', accent:'#dffb72', soft:'#ff91bd'},
};
const sans='"Microsoft YaHei UI","PingFang SC",Arial,sans-serif';
const display='"Arial Black","Microsoft YaHei UI","PingFang SC",Arial,sans-serif';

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
    function heading(value,size=96,maxWidth=780) {
        const lines=[];
        let line='';
        ctx.font='900 '+size+'px '+display;
        for (const char of String(value)) {
            if (line && ctx.measureText(line+char).width>maxWidth) {
                lines.push(line);
                line=char;
            } else line+=char;
        }
        if (line) lines.push(line);
        lines.slice(0,2).forEach((part,i)=>text(part,60,140+i*(size+15),size,{font:display,weight:900,width:maxWidth}));
    }
    function heart(x,y,size,fill,stroke=null,strokeWidth=12) {
        ctx.save();
        ctx.translate(x,y);
        ctx.scale(size,size);
        ctx.beginPath();
        ctx.moveTo(0,.48);
        ctx.bezierCurveTo(-.14,.27,-.58,.06,-.58,-.23);
        ctx.bezierCurveTo(-.58,-.58,-.18,-.68,0,-.35);
        ctx.bezierCurveTo(.18,-.68,.58,-.58,.58,-.23);
        ctx.bezierCurveTo(.58,.06,.14,.27,0,.48);
        ctx.closePath();
        if (fill) {ctx.fillStyle=fill;ctx.fill();}
        if (stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=strokeWidth/size;ctx.stroke();}
        ctx.restore();
    }
    function sparkle(x,y,size,color) {
        ctx.beginPath();
        ctx.moveTo(x,y-size);
        ctx.quadraticCurveTo(x+size*.13,y-size*.13,x+size,y);
        ctx.quadraticCurveTo(x+size*.13,y+size*.13,x,y+size);
        ctx.quadraticCurveTo(x-size*.13,y+size*.13,x-size,y);
        ctx.quadraticCurveTo(x-size*.13,y-size*.13,x,y-size);
        ctx.fillStyle=color;
        ctx.fill();
    }
    function ribbon(startY,endY,width,color) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-180,startY);
        ctx.bezierCurveTo(140,startY-350,540,endY+300,1080,endY);
        ctx.strokeStyle=color;
        ctx.lineWidth=width;
        ctx.lineCap='round';
        ctx.stroke();
        ctx.restore();
    }
    function photo(ref,x,y,w,h,full=false) {
        const image=getPhoto(ref,full);
        rect(x,y,w,h,soft,4);
        if (image?.naturalWidth && image.naturalHeight) {
            const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight);
            const sw=w/scale, sh=h/scale;
            ctx.drawImage(image,(image.naturalWidth-sw)/2,(image.naturalHeight-sh)*(full ? .3 : .5),sw,sh,x,y,w,h);
        } else {
            text(String(ref?.name || '?').slice(0,1),x+w/2,y+h*.62,Math.min(w,h)*.45,{font:display,color:ink,width:w*.8,align:'center'});
        }
    }
    function footer() {
        rect(0,1450,900,150,background);
        heart(80,1528,48,accent);
        text(slide.note,128,1541,32,{color:ink,width:710,weight:550});
    }
    function drawMetricArt() {
        if (slide.motif==='clock') {
            ribbon(930,1230,220,soft);
            const cx=450,cy=1120,r=242;
            rect(150,820,600,600,background,300);
            for(let hour=0;hour<24;hour++) {
                const angle=hour*Math.PI/12-Math.PI/2;
                ctx.beginPath();
                ctx.arc(cx,cy,r,angle-.081,angle+.081);
                ctx.strokeStyle=hour===slide.hour ? accent : soft;
                ctx.lineWidth=hour===slide.hour ? 48 : 24;
                ctx.lineCap='round';ctx.stroke();
            }
            text(String(slide.hour).padStart(2,'0'),cx,cy+62,172,{font:display,weight:900,width:330,align:'center'});
        } else if (slide.motif==='calendar') {
            ribbon(1150,950,160,soft);
            const total=Math.min(35,slide.amount || 0);
            for(let day=0;day<35;day++) {
                const x=126+(day%7)*108,y=890+Math.floor(day/7)*104;
                heart(x,y,68,day<total?accent:null,day<total?null:ink,5);
            }
        } else if (slide.motif==='books') {
            ribbon(1120,1000,200,soft);
            heart(450,1150,560,accent);
            heart(450,1150,405,background);
            heart(450,1150,270,ink);
            heart(450,1150,148,soft);
            sparkle(133,935,72,ink);
            sparkle(756,1350,90,soft);
        } else {
            ribbon(1000,1240,175,soft);
            ctx.save();
            ctx.translate(380,1060);
            ctx.rotate(-.15);
            rect(-290,-150,580,300,ink,115);
            heart(0,15,150,accent);
            ctx.restore();
            ctx.save();
            ctx.translate(540,1240);
            ctx.rotate(.12);
            rect(-225,-112,450,224,accent,100);
            heart(0,0,110,ink);
            ctx.restore();
            sparkle(140,1280,66,ink);
        }
    }
    if (slide.layout==='portrait') {
        ribbon(550,890,205,soft);
        ribbon(865,420,88,accent);
        heading(slide.title,76);
        ctx.save();
        ctx.translate(450,660);
        ctx.rotate(-.075);
        rect(-323,-370,670,780,ink,20);
        rect(-335,-385,670,780,accent,20);
        photo(slide.ref,-314,-364,628,738,true);
        ctx.restore();
        heart(768,1000,155,accent,ink,8);
        sparkle(118,1055,65,soft);
        text(slide.value,60,1170,113,{weight:900,width:780,font:display});
        text(slide.unit,60,1290,74,{weight:900,color:slide.theme==='night'||slide.theme==='ink'?accent:ink,width:780,font:display});
        text(slide.detail,60,1365,34,{width:780,weight:600});
        footer();
    } else if (slide.layout==='ranking') {
        heading(slide.title,86);
        text(slide.detail,60,201,28,{weight:650,width:780});
        text(slide.value,52,360,200,{color:ink,font:display,weight:900,width:780});
        heart(790,262,110,accent,ink,7);
        const entries=slide.entries;
        const rowHeight=entries.length>3?190:298;
        const imageSize=entries.length>3?133:218;
        entries.forEach((entry,i)=>{
            const y=405+i*rowHeight;
            rect(43,y,814,rowHeight-15,i===0?accent:soft,32);
            const rowInk=i===0&&slide.theme==='paper'?'#fff3f3':(slide.theme==='ink'?'#301b45':ink);
            text(String(i+1),65,y+rowHeight*.58,99,{font:display,color:rowInk,weight:900,width:95});
            photo(entry.ref,162,y+17,imageSize,imageSize);
            const nameX=162+imageSize+22;
            text(entry.ref.name,nameX,y+67,53,{font:display,weight:900,width:829-nameX,color:rowInk});
            text(entry.label,nameX,y+122,35,{width:829-nameX,color:rowInk,weight:650});
            if (i===0 && entries.length<=3) heart(789,y+rowHeight-72,52,rowInk);
        });
        footer();
    } else if (slide.layout==='summary') {
        heading(slide.title,88);
        text(slide.detail,60,275,38,{weight:650});
        rect(45,325,810,285,ink,38);
        text(slide.metrics[0][0],82,385,37,{color:accent,weight:700});
        text(slide.metrics[0][1],77,547,157,{color:accent,font:display,weight:900,width:720});
        slide.metrics.slice(1).forEach(([label,value],i)=>{
            const y=635+i*137;
            rect(45,y,810,116,i%2?soft:accent,30);
            text(label,78,y+72,40,{color:ink,weight:700,width:290});
            text(value,817,y+82,81,{color:ink,align:'right',font:display,weight:900,width:375});
        });
        ribbon(1220,1300,220,soft);
        if (slide.entries) {
            slide.entries.forEach((entry,i)=>{
                const x=slide.entries.length===1?450:160+i*290;
                ctx.save();
                ctx.translate(x,1230);
                ctx.rotate((i-1)*.09);
                rect(-118,-119,236,238,ink,12);
                photo(entry.ref,-105,-106,210,210);
                ctx.restore();
                if (slide.entries.length>1) text(entry.ref.name,x,1410,27,{weight:650,width:245,align:'center'});
            });
        } else heart(450,1250,320,ink);
        footer();
    } else {
        heading(slide.title);
        text(slide.value,40,580,250,{font:display,weight:900,width:820});
        text(slide.unit,60,705,94,{color:ink,font:display,weight:900,width:780});
        text(slide.detail,60,793,38,{weight:650,width:780});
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
    const wordSlide={layout:'metric',theme:'paper',motif:'books',title:'你们一起写下了',value:words,unit:wordUnit,detail:'约 '+(report.words/100000).toFixed(1)+' 本十万字小说',note:'每一句对话，都是你们故事的一行。'};
    const longestSlide={layout:'metric',theme:'olive',title:'舍不得结束的故事',value:fmt(report.longest.floors),unit:'楼',detail:'最长聊天 · '+report.longest.ref.name,note:'还想和 TA 多待一会儿。'};
    const habits=[];
    if (report.longestStreak) habits.push({layout:'metric',theme:'peach',motif:'calendar',amount:report.longestStreak,title:'连续赴约的日子',value:fmt(report.longestStreak),unit:'天',detail:'最长连续聊天天数',note:'这段日子里，每天都有一场相遇。'});
    if (report.mostActiveHour !== null) {
        const hour=report.mostActiveHour;
        const time=h=>String(h).padStart(2,'0')+':00';
        habits.push({layout:'metric',theme:'night',motif:'clock',hour,title:'最常赴约的时刻',value:time(hour),unit:'— '+time((hour+1)%24),detail:'你最常聊天的时段',note:'这个时刻，最常迎来新的剧情。'});
    }
    if (report.activeDays) habits.push({layout:'metric',theme:'olive',title:'在多少天里聊过天？',value:fmt(report.activeDays),unit:'天',detail:'有聊天记录的不同日期',note:'这些日子里，都留下过你们的对话。'});
    if (report.chats) habits.push({layout:'metric',theme:'ink',title:'平均每段故事有多长？',value:fmt(Math.round(report.floors/report.chats)),unit:'楼',detail:'每个聊天存档的平均楼层数',note:'每一段故事，都有自己的节奏。'});
    const ranked=[...report.owners].sort((a,b)=>b.words-a.words);
    const summaryMetrics=[['聊天字数',words+' '+wordUnit],['总楼层',fmt(report.floors)],['聊天存档',fmt(report.chats)],['聊天对象',fmt(report.owners.length)]];
    let slides;
    if (selectedOwner) {
        const character=ranked[0];
        summaryMetrics[3]=['相伴天数',character.days?fmt(character.days):'—'];
        slides=[
            {layout:'portrait',theme:'paper',title:'与你的每一次相遇',value:character.ref.name,unit:'共 '+fmt(report.floors)+' 楼',detail:fmt(report.chats)+' 个聊天存档',note:'在无数故事里，我又遇见了你。',ref:character.ref},
            wordSlide,
            {...longestSlide,detail:'你们最长的一份聊天存档'},
            ...(character.days ? [{layout:'metric',theme:'ink',title:'从初见到今天',value:fmt(character.days),unit:'天',detail:'相伴的日子',note:'如果还能重来一次，也想和你相遇。'}] : []),
            ...habits,
            {layout:'summary',theme:'peach',title:'只属于我们的纪念册',detail:character.ref.name,metrics:summaryMetrics,entries:[{ref:character.ref}],note:'期待下一次与你续写。'}
        ];
    } else {
        slides=[
            wordSlide,
            {layout:'portrait',theme:'night',title:'和谁的话总也说不完？',value:bestWords.ref.name,unit:bestValue+' '+bestUnit,detail:'与你聊天字数最多的角色',note:'字里行间，都是你们共同写下的故事。',ref:bestWords.ref},
            longestSlide,
            ...(bestDays.days?[{layout:'portrait',theme:'olive',title:'最早走进你故事的人',value:bestDays.ref.name,unit:fmt(bestDays.days)+' 天',detail:'从第一次聊天到今天',note:'从那次初见，到今天的每一个新篇章。',ref:bestDays.ref}]:[]),
            ...habits
        ];
        for (const size of [3,5]) {
            if (ranked.length < 2 || (size===5 && ranked.length<=3)) continue;
            slides.push({layout:'ranking',theme:size===3?'paper':'ink',title:size===3?'你的故事搭档榜':'字数最多的主角们',value:'TOP '+Math.min(size,ranked.length),detail:'按聊天字数排序',entries:ranked.slice(0,size).map(item=>({ref:item.ref,label:wordUnits(item.words).join(' ')})),note:'每个名字背后，都有一段你们共同写下的故事。'});
        }
        slides.push({layout:'summary',theme:'peach',title:'你的恋爱剧场',detail:'全部聊天记录',metrics:summaryMetrics,entries:ranked.slice(0,3).map(item=>({ref:item.ref})),note:'故事还没落幕，下一幕见。'});
    }
    if (!selectedOwner && ranked.length > 1) {
        const options = ranked.slice(0,Math.min(3,ranked.length));
        options.sort((a,b)=>a.ref.name.localeCompare(b.ref.name));
        slides.splice(1,0,{layout:'metric',theme:'paper',title:'猜猜谁和你写下最多故事？',
            value:'',unit:'',detail:'按聊天字数统计',note:'选一个名字，再揭晓答案。',quiz:options});
    }
    const totals=element('div','cam-totals');
    for (const [value,label] of [[words+' '+wordUnit,'总聊天字数'],[fmt(report.floors),'总楼层'],[fmt(report.chats),'聊天存档'],[report.owners.length,'聊天对象']]) {
        const metric=element('div','cam-metric');
        metric.append(element('strong','',value),element('span','',label));totals.append(metric);
    }
    const layout=element('div','cam-recap-layout');
    const deck=element('div','cam-deck');
    const frame=element('div','cam-story-frame');
    const canvas=element('canvas','cam-recap-canvas');
    canvas.width=WIDTH;canvas.height=HEIGHT;canvas.setAttribute('role','img');
    const navigation=element('div','cam-recap-nav');
    const progress=element('div','cam-recap-progress');
    let index=0;
    let animatedIndex=-1;
    let guessed=false;
    let quizAnswer=null;
    let storyHistory=false;
    const quiz=element('div','cam-story-quiz');
    const portraits=new Map();
    const previous=button('‹',()=>{index=Math.max(0,index-1);update();});
    previous.setAttribute('aria-label','上一页');
    const next=button('›',()=>{if (slides[index].quiz && !guessed) return; index=Math.min(slides.length-1,index+1);update();});
    next.setAttribute('aria-label','下一页');
    navigation.append(previous,progress,next);
    const controls=element('div','cam-story-tools');
    function iconButton(label, icon, action) {
        const control=button('',action,'cam-story-tool');
        control.title=label;
        control.setAttribute('aria-label',label);
        const glyph=element('i','fa-solid fa-'+icon);
        glyph.setAttribute('aria-hidden','true');
        control.append(glyph);
        return control;
    }
    let player=null;
    let muted=false;
    function showMuteState() {
        const label=muted?'开启音乐':'静音';
        mute.title=label;
        mute.setAttribute('aria-label',label);
        mute.setAttribute('aria-pressed',String(muted));
        mute.firstElementChild.className=muted?'fa-solid fa-volume-xmark':'fa-solid fa-volume-high';
    }
    function stopMusic() {
        const audio=player;
        player=null;
        if (!audio) return;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
    }
    function playMusic() {
        if (muted || !deck.classList.contains('cam-story-fullscreen') || ui.signal?.aborted) return;
        if (!player) {
            player=new Audio('https://771553.xyz/file/studio/lzXOvLU341U9GGxF.mp3');
            player.loop=true;
        }
        const audio=player;
        audio.play().catch(error=>{
            if (player!==audio || muted || error.name==='AbortError') return;
            stopMusic();
            muted=true;
            showMuteState();
            globalThis.toastr?.info?.('音乐加载失败，点按音量图标重试');
        });
    }
    const mute=iconButton('静音','volume-high',()=>{
        muted=!muted;
        if (muted) player?.pause();
        else playMusic();
        showMuteState();
    });
    showMuteState();
    const save=iconButton('下载分享图片','download',()=>{
        const page=index+1;
        try {
            canvas.toBlob(blob=>{
                if (blob) download(blob,'聊天回顾-'+page+'.png');
            },'image/png');
        } catch {
            globalThis.toastr?.error?.('无法保存分享图');
        }
    });
    const launch=button('⛶',()=>{
        index=0; guessed=false; quizAnswer=null; update();
        history.pushState({...history.state,camRecap:true},'');
        storyHistory=true;
        deck.classList.add('cam-story-fullscreen');
        if (typeof deck.showPopover === 'function') {
            deck.setAttribute('popover','manual');
            deck.showPopover();
        }
        playMusic();
        canvas.focus();
    },'cam-primary cam-story-launch');
    launch.setAttribute('aria-label','全屏查看回顾');
    launch.title='全屏查看回顾';
    function leaveStory() {
        stopMusic();
        if (deck.hasAttribute('popover') && deck.matches(':popover-open')) deck.hidePopover();
        deck.removeAttribute('popover');
        deck.classList.remove('cam-story-fullscreen');
        launch.focus({preventScroll:true});
        if (storyHistory && history.state?.camRecap) { storyHistory=false; history.back(); }
        else storyHistory=false;
    }
    const closeStory=iconButton('退出全屏回顾','xmark',leaveStory);
    ui.signal?.addEventListener('abort',stopMusic,{once:true});
    window.addEventListener('pagehide',stopMusic,{signal:ui.signal});
    deck.addEventListener('beforetoggle',event=>{
        if (event.newState==='closed') stopMusic();
    });
    window.addEventListener('popstate',()=>{
        if (storyHistory && deck.classList.contains('cam-story-fullscreen')) { storyHistory=false; closeStory.click(); }
    },{signal:ui.signal});

    canvas.tabIndex=0;
    canvas.addEventListener('click',event=>{
        if (!deck.classList.contains('cam-story-fullscreen')) return;
        if (slides[index].quiz && !guessed) return;
        const bounds=canvas.getBoundingClientRect();
        index=Math.max(0,Math.min(slides.length-1,index+(event.clientX<bounds.left+bounds.width/2?-1:1)));
        update();
    });
    deck.addEventListener('keydown',event=>{
        if (event.key==='Escape' && deck.classList.contains('cam-story-fullscreen')) closeStory.click();
        if (event.key==='ArrowLeft') previous.click();
        if (event.key==='ArrowRight') next.click();
    });
    let startX=null;
    canvas.addEventListener('touchstart',event=>{startX=event.touches[0].clientX;},{passive:true});
    canvas.addEventListener('touchend',event=>{
        if (startX===null) return;
        const distance=event.changedTouches[0].clientX-startX;
        startX=null;
        if (Math.abs(distance)>60) { event.preventDefault(); distance>0?previous.click():next.click(); }
    });
    controls.append(mute,save,closeStory);
    frame.append(canvas,launch,controls,quiz);
    deck.append(navigation,frame);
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
        quiz.replaceChildren();
        quiz.hidden=!slide.quiz;
        if (slide.quiz) {
            for (const candidate of slide.quiz) {
                const choice=button(candidate.ref.name,()=>{
                    guessed=true;
                    quizAnswer=candidate;
                    update();
                },'cam-quiz-choice');
                choice.disabled=guessed;
                quiz.append(choice);
            }
            if (guessed && quizAnswer) {
                const correct=quizAnswer.words===bestWords.words;
                quiz.append(element('p','cam-quiz-feedback',correct?'猜对了！':'再揭晓答案：'+bestWords.ref.name));
                quiz.append(button('查看答案',()=>{index=Math.min(slides.length-1,index+1);update();},'cam-quiz-continue'));
            }
        }
        if (slide.layout==='portrait') loadPhoto(slide.ref,true);
        if (slide.entries) for (const entry of slide.entries) loadPhoto(entry.ref);
        drawCurrent();
        if (animatedIndex !== index) {
            animatedIndex=index;
            canvas.classList.remove('cam-slide-enter');
            void canvas.offsetWidth;
            canvas.classList.add('cam-slide-enter');
        }
        previous.disabled=index===0;next.disabled=index===slides.length-1;
        progress.replaceChildren(...slides.map((slide,position)=>{
            const tab=button('',()=>{index=position;update();},'cam-recap-step'+(position===index?' active':''));
            tab.disabled=Boolean(slides[index].quiz && !guessed && position>index); tab.setAttribute('aria-label',slide.title);tab.setAttribute('aria-current',position===index?'step':'false');return tab;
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
