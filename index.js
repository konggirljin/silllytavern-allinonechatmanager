import { bareChatId, chatKey, normalizeArchive, bookmarkRecord, resolveFloor, findFloors, exportText, calculateStats } from './data.mjs';
import { renderRecap } from './recap.mjs';

const ID = 'chatArchiveManager';
const extraTags = ['snow','small_theatre','theatre','状态栏','小剧场','摘要','summary','branches','options','option'];
const context = () => SillyTavern.getContext();
const settings = () => {
    const store = context().extensionSettings;
    store[ID] ??= {};
    if (!Array.isArray(store[ID].favorites)) store[ID].favorites = [];
    store[ID].tags ??= 'thinking, think, thought, ecot, cot, story_prep, foundation, ws_galstatus, ws_comments, ws_todo, ws_activeworld, ws_knowledgecard, ws_writer_notes, ws_achievement, ws_user_rpg_hud, gal_data, script, style';
    if (!store[ID].tagDefaultsUpdated) {
        const existing = new Set(store[ID].tags.split(/[,，\s]+/).map(tag => tag.toLowerCase()));
        store[ID].tags = [store[ID].tags, ...extraTags.filter(tag => !existing.has(tag.toLowerCase()))].filter(Boolean).join(', ');
        store[ID].tagDefaultsUpdated = true;
        context().saveSettingsDebounced();
    }
    if (!store[ID].mediaTagDefaultsUpdated) {
        const existing = new Set(store[ID].tags.split(/[,，\s]+/).map(tag => tag.toLowerCase()));
        store[ID].tags = [store[ID].tags,...['image','tl','i-tts','tts'].filter(tag => !existing.has(tag))].filter(Boolean).join(', ');
        store[ID].mediaTagDefaultsUpdated = true;
        context().saveSettingsDebounced();
    }
    return store[ID];
};
const favorites = () => settings().favorites;
const saveSettings = () => context().saveSettingsDebounced();
const numberFormat = new Intl.NumberFormat('zh-CN');
const element = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
};
function button(text, action, cls = '') {
    const item = element('button', 'cam-button ' + cls, text);
    item.type = 'button';
    item.addEventListener('click', action);
    return item;
}
function ownerRef(kind, owner, name, chat) {
    return {kind, owner:String(owner), name, chat:bareChatId(chat)};
}
function currentRef() {
    const ctx = context();
    if (!ctx.chatId) return null;
    if (ctx.groupId) {
        const group = (ctx.groups ?? []).find(g => String(g.id) === String(ctx.groupId));
        return group ? ownerRef('group',group.id,group.name,ctx.chatId) : null;
    }
    const char = ctx.characters?.[ctx.characterId];
    return char?.avatar ? ownerRef('character',char.avatar,char.name,ctx.chatId) : null;
}
function currentMatches(ref) {
    const active = currentRef();
    return active && chatKey(ref) === chatKey(active);
}
async function post(path, body, signal) {
    const response = await fetch(path, {method:'POST',headers:context().getRequestHeaders(),
        body:JSON.stringify(body),signal});
    if (!response.ok) throw new Error('无法读取聊天存档（HTTP ' + response.status + '）');
    return response.json();
}
async function loadChat(ref, signal) {
    if (currentMatches(ref)) return context().chat.slice();
    const data = ref.kind === 'group'
        ? await post('/api/chats/group/get',{id:ref.chat},signal)
        : await post('/api/chats/get',{avatar_url:ref.owner,file_name:ref.chat},signal);
    return normalizeArchive(data);
}
async function* allArchives(signal, onFailure, selectedOwner = null) {
    const snapshot = context();
    const refs = new Map();
    const active = currentRef();
    if (active && (!selectedOwner || roleKey(active) === selectedOwner)) {
        refs.set(chatKey(active), active);
        yield {ref:active,messages:context().chat.slice()};
    }
    for (const char of (snapshot.characters ?? []).filter(c => c?.avatar && c.avatar !== 'none')) {
        if (selectedOwner && JSON.stringify(['character',String(char.avatar)]) !== selectedOwner) continue;
        signal.throwIfAborted();
        try {
            const chats = await post('/api/characters/chats',{avatar_url:char.avatar},signal);
            if (chats?.error) throw new Error('角色存档列表读取失败');
            for (const entry of Object.values(chats ?? {})) {
                if (!entry?.file_name) continue;
                const ref = ownerRef('character',char.avatar,char.name,entry.file_name);
                refs.set(chatKey(ref),ref);
            }
        } catch (error) { if (signal.aborted) throw error; onFailure(); }
    }
    for (const group of snapshot.groups ?? []) {
        if (selectedOwner && JSON.stringify(['group',String(group.id)]) !== selectedOwner) continue;
        for (const chat of new Set([...(group.chats ?? []),group.chat_id].filter(Boolean))) {
            const ref = ownerRef('group',group.id,group.name,chat);
            refs.set(chatKey(ref),ref);
        }
    }
    for (const ref of refs.values()) {
        if (active && chatKey(active) === chatKey(ref)) continue;
        signal.throwIfAborted();
        try { yield {ref,messages:await loadChat(ref,signal)}; }
        catch (error) { if (signal.aborted) throw error; onFailure(); }
    }
}
function matchingFavorite(ref, floor, messages) {
    return favorites().find(item => chatKey(item.ref) === chatKey(ref) && resolveFloor(item,messages) === floor);
}
function toggleFavorite(ref, floor) {
    if (!currentMatches(ref)) return;
    const messages = context().chat;
    const message = messages[floor];
    if (!message) return;
    const existing = matchingFavorite(ref,floor,messages);
    if (existing) favorites().splice(favorites().indexOf(existing),1);
    else favorites().push(bookmarkRecord(ref,message,floor));
    saveSettings();
    updateCrowns();
    if (globalThis.toastr) toastr.success(existing ? '已取消收藏' : '已收藏楼层');
}
function removeFavorite(record) {
    const index = favorites().indexOf(record);
    if (index >= 0) favorites().splice(index,1);
    saveSettings();
    updateCrowns();
}
function updateCrowns(rows = document.querySelectorAll('#chat .mes[mesid]')) {
    const ref = currentRef();
    if (!ref) return;
    const messages = context().chat;
    const saved = new Set(favorites().filter(item => chatKey(item.ref) === chatKey(ref)).map(item => resolveFloor(item,messages)));
    for (const row of rows) {
        if (!row.isConnected) continue;
        const menu = row.querySelector('.extraMesButtons');
        if (!menu) continue;
        const floor = Number(row.getAttribute('mesid'));
        let crown = menu.querySelector('.cam-crown');
        if (!crown) {
            crown = element('button','mes_button cam-crown fa-solid fa-crown');
            crown.type = 'button';
            crown.addEventListener('click', event => {
                event.preventDefault(); event.stopPropagation();
                const active = currentRef();
                if (active) toggleFavorite(active,Number(row.getAttribute('mesid')));
            });
            menu.append(crown);
        }
        const pressed = String(saved.has(floor));
        if (crown.getAttribute('aria-pressed') !== pressed) {
            crown.setAttribute('aria-pressed',pressed);
            crown.title = pressed === 'true' ? '取消收藏楼层' : '收藏楼层';
            crown.setAttribute('aria-label',crown.title);
        }
    }
}
let jumping = false;
async function jumpTo(record, signal, reportProgress=notice) {
    if (jumping) throw new Error('正在跳转，请等待当前操作完成');
    jumping = true;
    try {
    const ref = record.ref;
    let ctx = context();
    if ((typeof ctx.isGenerating === 'function' && ctx.isGenerating()) || document.body.dataset.generating === 'true') throw new Error('请等待当前回复生成完成');
    if (!currentMatches(ref)) {
        if (resolveFloor(record, await loadChat(ref,signal)) < 0) throw new Error('原楼层已删除或内容已变更');
        signal?.throwIfAborted();
        if (ref.kind === 'character') {
            const id = ctx.characters.findIndex(char => char.avatar === ref.owner);
            if (id < 0) throw new Error('原角色已不存在');
            if (String(ctx.characterId) !== String(id) || ctx.groupId != null) await ctx.selectCharacterById(String(id));
            ctx = context();
            if (ctx.characters[ctx.characterId]?.avatar !== ref.owner || ctx.groupId != null) throw new Error('无法切换到该角色');
            if (!currentMatches(ref)) await ctx.openCharacterChat(ref.chat);
        } else {
            const group = ctx.groups.find(g => String(g.id) === ref.owner);
            if (!group) throw new Error('原群聊已不存在');
            if (String(ctx.groupId) !== ref.owner) {
                const {openGroupById} = await import('/scripts/group-chats.js');
                if (typeof openGroupById !== 'function' || !await openGroupById(group.id)) throw new Error('无法切换到该群聊');
            }
            if (!currentMatches(ref)) await context().openGroupChat(group.id,ref.chat);
        }
    }
    if (!currentMatches(ref)) throw new Error('无法打开原聊天');
    const floor = resolveFloor(record,context().chat);
    if (floor < 0) throw new Error('原楼层已删除或内容已变更');
    const selector = '#chat .mes[mesid="' + floor + '"]';
    let row = document.querySelector(selector);
    if (!row) {
        reportProgress('正在加载历史楼层，可以关闭窗口取消');
        const {showMoreMessages} = await import('/script.js');
        if (typeof showMoreMessages !== 'function') throw new Error('当前酒馆版本不支持自动加载历史楼层');
        let previous = Infinity;
        const pageSize = Number(context().powerUserSettings?.chat_truncation);
        const batchLimit = Math.min(30, pageSize > 0 ? Math.max(1,Math.floor(pageSize)) : 30);
        let batchSize = Math.min(5,batchLimit);
        while (!row) {
            signal?.throwIfAborted();
            if (!currentMatches(ref)) throw new Error('聊天已切换，跳转已停止');
            const first = document.querySelector('#chat .mes[mesid]');
            if (!first) throw new Error('当前没有可加载的聊天楼层');
            const firstId = Number(first.getAttribute('mesid'));
            if (!Number.isInteger(firstId) || firstId <= floor || firstId >= previous) {
                throw new Error('无法加载目标楼层，其他长聊天优化可能限制了历史楼层的显示');
            }
            previous = firstId;
            reportProgress('正在加载历史楼层，距离目标还有 '+(firstId-floor)+' 楼');
            await new Promise(resolve => setTimeout(resolve, 0));
            signal?.throwIfAborted();
            if (!currentMatches(ref)) throw new Error('聊天已切换，跳转已停止');
            const started = performance.now();
            await showMoreMessages(Math.min(batchSize,firstId-floor));
            const elapsed = performance.now() - started;
            if (elapsed < 25) {
                batchSize = Math.min(batchLimit,batchSize * 2);
            } else if (elapsed > 80) {
                batchSize = Math.max(1,Math.floor(batchSize / 2));
            }
            await new Promise(resolve => setTimeout(resolve, 0));
            row = document.querySelector(selector);
        }
    }
    signal?.throwIfAborted();
    if (!row || !currentMatches(ref)) throw new Error('无法显示目标楼层');
    reportProgress('');
    closeManager();
    row.scrollIntoView({block:'center',behavior:'instant'});
    row.classList.add('cam-highlight');
    setTimeout(() => row.classList.remove('cam-highlight'),1800);
    } finally {
        jumping = false;
    }
}

const dialog = element('div','cam-dialog');
dialog.id = 'cam-manager-window';
dialog.hidden = true;
dialog.setAttribute('role','dialog');
dialog.setAttribute('aria-modal','false');
const heading = element('h2','cam-heading','聊天记录管理器');
heading.id = 'cam-window-title';
dialog.setAttribute('aria-labelledby',heading.id);
const toolbar = element('div','cam-toolbar');
const body = element('div','cam-body');
const status = element('div','cam-status');
status.setAttribute('role','status');
const header = element('header','cam-header');
header.append(heading,toolbar);
dialog.append(header,status,body);
document.body.append(dialog);
let activeOperation = null;
let savedRole = null;
let queryValue = '';
let searchScope = 'current';
let minimized = false;
let managerHistory = false;
let restoringManagerView = false;
const minimize = button('−',() => setMinimized(!minimized),'cam-minimize');
function setMinimized(value) {
    minimized = value;
    dialog.classList.toggle('cam-minimized',value);
    minimize.textContent = value ? '□' : '−';
    minimize.title = value ? '还原窗口' : '最小化窗口';
    minimize.setAttribute('aria-label',minimize.title);
    minimize.setAttribute('aria-expanded',String(!value));
}
setMinimized(false);
let drag = null;
header.addEventListener('pointerdown',event => {
    if (event.button !== 0 || event.target.closest('button')) return;
    const rect = dialog.getBoundingClientRect();
    drag = {id:event.pointerId,x:event.clientX,y:event.clientY,left:rect.left,top:rect.top};
    header.setPointerCapture(event.pointerId);
    event.preventDefault();
});
header.addEventListener('pointermove',event => {
    if (!drag || event.pointerId !== drag.id) return;
    const width = dialog.offsetWidth, height = dialog.offsetHeight;
    const left = Math.max(0,Math.min(window.innerWidth-width,drag.left+event.clientX-drag.x));
    const top = Math.max(0,Math.min(window.innerHeight-height,drag.top+event.clientY-drag.y));
    dialog.style.left = left+'px';
    dialog.style.top = top+'px';
    dialog.style.right = 'auto';
    dialog.style.bottom = 'auto';
    dialog.style.margin = '0';
});
header.addEventListener('pointerup',event => { if (drag?.id === event.pointerId) drag = null; });
header.addEventListener('pointercancel',() => { drag = null; });
window.addEventListener('resize',() => {
    if (dialog.hidden || !dialog.style.left) return;
    dialog.style.left = Math.max(0,Math.min(parseFloat(dialog.style.left),window.innerWidth-dialog.offsetWidth))+'px';
    dialog.style.top = Math.max(0,Math.min(parseFloat(dialog.style.top),window.innerHeight-dialog.offsetHeight))+'px';
});
function beginView(name, title) {
    activeOperation?.abort();
    if (!dialog.hidden && managerHistory && !restoringManagerView) history.pushState({...history.state,camManagerView:name},'');
    activeOperation = new AbortController();
    heading.textContent = title;
    toolbar.replaceChildren();
    status.textContent = '';
    body.replaceChildren();
    if (name !== 'search') toolbar.append(button('‹',showSearch,'cam-back'));
    toolbar.append(button('×',closeManager,'cam-close'));
    return activeOperation.signal;
}
function notice(text) { status.textContent = text; }
function presentError(error, signal) {
    if (!signal?.aborted) notice(error.message || '操作失败');
}
function openManager(view) {
    try {
        const wasClosed = dialog.hidden;
        if (!dialog.isConnected) document.body.append(dialog);
        dialog.hidden = false;
        dialog.style.setProperty('display','flex','important');
        if (typeof dialog.showPopover === 'function') {
            try {
                dialog.setAttribute('popover','manual');
                if (!dialog.matches(':popover-open')) dialog.showPopover();
            } catch {
                dialog.removeAttribute('popover');
            }
        }
        setMinimized(false);
        if (wasClosed) { dialog.style.left=''; dialog.style.top=''; dialog.style.right=''; dialog.style.bottom=''; dialog.style.margin=''; }
        if (wasClosed) { history.pushState({...history.state,camManager:true},''); managerHistory=true; }
        if (typeof view === 'function') view();
        else if (wasClosed || !toolbar.children.length) showSearch();
        syncSearchScope();
    } catch (error) {
        console.error('[Chat Archive Manager] 无法打开管理器',error);
        notice('无法打开管理器：' + (error.message || '未知错误'));
        globalThis.toastr?.error?.('无法打开聊天记录管理器：' + (error.message || '未知错误'));
    }
}
function closeManager() {
    if (managerHistory && history.state?.camManager) { managerHistory=false; history.back(); }
    else managerHistory=false;
    activeOperation?.abort();
    if (typeof dialog.hidePopover === 'function' && dialog.matches(':popover-open')) dialog.hidePopover();
    dialog.hidden = true;
    dialog.style.removeProperty('display');
}
function highlightText(container, text, keyword = '') {
    if (!keyword || /^#?\d+$/.test(keyword)) { container.textContent = text; return; }
    const term = keyword.toLocaleLowerCase();
    const lower = text.toLocaleLowerCase();
    container.replaceChildren();
    let offset = 0, index = lower.indexOf(term);
    while (index !== -1) {
        container.append(document.createTextNode(text.slice(offset,index)),element('mark','cam-match',text.slice(index,index+keyword.length)));
        offset = index + keyword.length;
        index = lower.indexOf(term,offset);
    }
    container.append(document.createTextNode(text.slice(offset)));
}
const reader = element('div','cam-dialog cam-reader');
reader.id = 'cam-reader-window';
reader.hidden = true;
reader.setAttribute('role','dialog');
reader.setAttribute('aria-modal','false');
reader.setAttribute('aria-labelledby','cam-reader-title');
document.body.append(reader);
let readerOperation = null;
let readerHistory = false;
function closeReader() {
    if (readerHistory && history.state?.camReader) { readerHistory=false; history.back(); }
    else readerHistory=false;
    readerOperation?.abort();
    if (typeof reader.hidePopover==='function' && reader.matches(':popover-open')) reader.hidePopover();
    reader.hidden=true;
    reader.style.removeProperty('display');
}
window.addEventListener('popstate',()=>{
    if (dialog.querySelector('.cam-story-fullscreen')) return;
    if (readerHistory && !reader.hidden) { readerHistory=false; closeReader(); return; }
    if (managerHistory && !dialog.hidden) {
        if (history.state?.camManagerView && history.state.camManagerView!=='search') { restoringManagerView=true; showSearch(); restoringManagerView=false; return; }
        managerHistory=false;
        closeManager();
    }
});
function floorTitle(record) {
    return '#'+record.floor+' '+(record.name || record.ref.name);
}
function archiveTitle(record) {
    return record.ref.chat;
}
function favoriteTitle(record) {
    return record.title?.trim() || floorTitle(record);
}
async function openReader(record,{keyword='',favorite=false}={}) {
    closeReader();
    const controller=new AbortController();
    readerOperation=controller;
    const signal=controller.signal;
    history.pushState({...history.state,camReader:true},'');
    readerHistory=true;
    const header=element('header','cam-reader-header');
    const heading=element('h2','cam-heading',favoriteTitle(record));
    heading.id='cam-reader-title';
    const metadata=element('div','cam-reader-source',floorTitle(record)+' · '+archiveTitle(record));
    const labels=element('div','cam-reader-heading');
    labels.append(heading,metadata);
    const actions=element('div','cam-reader-actions');
    const jump=button('跳转',async ()=>{
        jump.disabled=true;
        try { await jumpTo(record,signal,text=>{feedback.textContent=text;}); closeReader(); }
        catch(error) { if (!signal.aborted) feedback.textContent=error.message || '跳转失败'; }
        finally {jump.disabled=false;}
    });
    actions.append(jump,button('‹',closeReader,'cam-reader-back'));
    if (favorite) {
        const remove=button('取消收藏',()=>{
            removeFavorite(record);
            closeReader();
            if (body.querySelector('.cam-saved-list')) showFavorites();
        },'cam-reader-remove');
        actions.prepend(remove);
    }
    header.append(labels,actions);
    let readerDrag = null;
    header.addEventListener('pointerdown', event => {
        if (event.button !== 0 || event.target.closest('button')) return;
        const rect = reader.getBoundingClientRect();
        readerDrag = {id:event.pointerId,x:event.clientX,y:event.clientY,left:rect.left,top:rect.top};
        header.setPointerCapture(event.pointerId);
    });
    header.addEventListener('pointermove', event => {
        if (!readerDrag || event.pointerId !== readerDrag.id) return;
        reader.style.left = Math.max(0,Math.min(innerWidth-reader.offsetWidth,readerDrag.left+event.clientX-readerDrag.x))+'px';
        reader.style.top = Math.max(0,Math.min(innerHeight-reader.offsetHeight,readerDrag.top+event.clientY-readerDrag.y))+'px';
        reader.style.right='auto'; reader.style.bottom='auto'; reader.style.margin='0';
    });
    header.addEventListener('pointerup',()=>{readerDrag=null;});
    header.addEventListener('pointercancel',()=>{readerDrag=null;});
    reader.style.left=''; reader.style.top=''; reader.style.right=''; reader.style.bottom=''; reader.style.margin='';
    const feedback=element('div','cam-reader-feedback');
    feedback.setAttribute('role','status');
    const content=element('div','cam-reader-body');
    reader.replaceChildren(header,feedback,content);
    reader.hidden=false;
    reader.style.setProperty('display','flex','important');
    if (typeof reader.showPopover==='function') {
        try {
            reader.setAttribute('popover','manual');
            reader.showPopover();
        } catch { reader.removeAttribute('popover'); }
    }
    function showMessage(item, isTarget) {
        const section=element('article','cam-reader-message'+(isTarget?' cam-reader-target':''));
        const label=element('div','cam-reader-message-title',floorTitle(item));
        if (item.hidden) label.append(element('span','',' 👻'));
        const text=element('p','cam-reader-text');
        highlightText(text,item.text,keyword);
        section.append(label,text);
        content.append(section);
    }
    try {
        let previous=record.previous, target=record;
        if (favorite || !Object.hasOwn(record,'previous')) {
            feedback.textContent='正在读取楼层…';
            const messages=await loadChat(record.ref,signal);
            signal.throwIfAborted();
            const floor=resolveFloor(record,messages);
            if (floor<0) throw new Error('原楼层无法定位');
            const asRecord=index=>({ref:record.ref,floor:index,name:String(messages[index].name ?? ''),hidden:Boolean(messages[index].is_system),text:messages[index].mes || ''});
            target=asRecord(floor);
            previous=floor>0?asRecord(floor-1):null;
            metadata.textContent=floorTitle(target)+' · '+archiveTitle(record);
            if (!record.title) heading.textContent=floorTitle(target);
            feedback.textContent='';
        }
        if (previous) showMessage(previous,false);
        showMessage(target,true);
    } catch (error) {
        if (signal.aborted) return;
        feedback.textContent=(error.message || '无法读取楼层')+'。以下为保存的预览。';
        showMessage(record,true);
    }
}
function rowFor(record, {global = false, keyword = ''} = {}) {
    const row = element('article','cam-row');
    const meta = element('div','cam-meta');
    meta.append(element('span','cam-floor','#'+record.floor),element('span','',record.name || record.ref.name));
    if (record.hidden) meta.append(element('span','','👻'));
    if (global) meta.append(element('span','cam-source',record.ref.name + ' · ' + record.ref.chat));
    const content = element('p','cam-excerpt');
    const match = keyword && !/^#?\d+$/.test(keyword) ? record.text.toLocaleLowerCase().indexOf(keyword.toLocaleLowerCase()) : -1;
    if (match >= 0) {
        const start = Math.max(0,match-35);
        const end = Math.min(record.text.length,match+keyword.length+700);
        highlightText(content,(start?'…':'')+record.text.slice(start,end)+(end<record.text.length?'…':''),keyword);
    } else highlightText(content,record.text,keyword);
    const controls = element('div','cam-row-actions');
    const signal = activeOperation?.signal;
    const jump = button('跳转', async () => {
        jump.disabled = true;
        try { await jumpTo(record,signal); }
        catch (error) { presentError(error,signal); }
        finally { jump.disabled = false; }
    });
    const crown=button('',async ()=>{
        crown.disabled=true;
        try {
            const messages=await loadChat(record.ref,signal);
            const floor=resolveFloor(record,messages);
            if (floor<0) throw new Error('原楼层无法定位');
            const existing=matchingFavorite(record.ref,floor,messages);
            if (existing) removeFavorite(existing);
            else { favorites().push(bookmarkRecord(record.ref,messages[floor],floor)); saveSettings(); updateCrowns(); }
            crown.setAttribute('aria-pressed',String(!existing));
            crown.title=existing?'收藏楼层':'取消收藏'; crown.setAttribute('aria-label',crown.title);
        } catch(error) { presentError(error,signal); }
        finally { crown.disabled=false; }
    },'cam-result-crown fa-solid fa-crown');
    crown.title='收藏楼层';
    crown.setAttribute('aria-label','收藏楼层');
    crown.setAttribute('aria-pressed',String(favorites().some(item=>chatKey(item.ref)===chatKey(record.ref) && item.floor===record.floor)));
    controls.append(crown,jump);
    const read=()=>openReader(record,{keyword});
    row.classList.add('cam-readable-row');
    row.addEventListener('click',event=>{
        if (!event.target.closest('button') && !window.getSelection()?.toString()) read();
    });
    row.append(meta,content,controls);
    return row;
}
function renderResults(list, records, global, keyword) {
    list.replaceChildren();
    if (!records.length) { list.append(element('p','cam-empty','没有找到相关楼层')); return; }
    let offset = 0;
    const more = button('加载更多',appendPage);
    function appendPage() {
        more.remove();
        const next = records.slice(offset,offset+100);
        list.append(...next.map(record => rowFor(record,{global,keyword})));
        offset += next.length;
        if (offset < records.length) list.append(more);
    }
    appendPage();
}
function showSearch() {
    beginView('search','聊天记录管理器');
    toolbar.prepend(button('统计',showStats),button('查看收藏',() => {savedRole=null;showFavorites();}),button('导出聊天',showExport));
    const form = element('form','cam-search');
    const query = element('input','cam-input');
    query.placeholder = '搜索关键词 / 楼层编号';
    query.value = queryValue;
    query.setAttribute('aria-label','搜索关键词或楼层编号');
    const scope = element('select','cam-input cam-scope');
    for (const [value,label] of [['current','当前聊天'],['global','全局搜索']]) {
        const option = element('option','',label); option.value=value; scope.append(option);
    }
    scope.value=searchScope;
    const submit = element('button','cam-button cam-primary cam-search-submit','⌕'); submit.type='submit'; submit.setAttribute('aria-label','搜索');
    form.append(query,scope,submit);
    const list = element('div','cam-results');
    body.append(form,list);
    syncSearchScope();
    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (submit.disabled) return;
        activeOperation?.abort();
        activeOperation = new AbortController();
        const signal = activeOperation.signal;
        queryValue = query.value; searchScope = scope.value;
        const term = queryValue.trim(), global = searchScope === 'global';
        list.replaceChildren();
        submit.disabled=true;
        submit.classList.add('cam-loading');
        submit.textContent='搜索中';
        form.setAttribute('aria-busy','true');
        notice('正在搜索…');
        const records = [];
        let failed=0, count=0;
        try {
            if (!global) {
                const ref = currentRef();
                if (!ref) throw new Error('请先打开一个聊天');
                for (const record of findFloors(ref,context().chat,term)) records.push(record);
            } else {
                if (!term) throw new Error('请输入搜索关键词或楼层编号');
                for await (const archive of allArchives(signal,() => failed++)) {
                    if (signal.aborted) return;
                    for (const record of findFloors(archive.ref,archive.messages,term)) records.push(record);
                    notice('已查找 '+(++count)+' 个聊天');
                }
            }
            if (signal.aborted) return;
            renderResults(list,records,global,term);
            notice(records.length+' 条结果'+(failed?' · '+failed+' 个存档读取失败':''));
        } catch (error) { presentError(error,signal); }
        finally {
            submit.disabled=false;
            submit.classList.remove('cam-loading');
            submit.textContent='⌕';
            form.setAttribute('aria-busy','false');
        }
    });
}
function syncSearchScope() {
    const scope=body.querySelector('.cam-scope');
    if (!scope) return;
    const active=Boolean(currentRef());
    const currentOption=scope.querySelector('option[value="current"]');
    if (currentOption) currentOption.disabled=!active;
    if (!active && scope.value==='current') scope.value='global';
}
function roleKey(ref) { return JSON.stringify([ref.kind,ref.owner]); }
function avatarFor(ref) {
    if (ref.kind === 'character') return context().getThumbnailUrl('avatar',ref.owner);
    const group = context().groups.find(g => String(g.id) === ref.owner);
    if (group?.avatar_url) return group.avatar_url;
    return group?.members?.[0] ? context().getThumbnailUrl('avatar',group.members[0]) : '';
}
function recapPhotoFor(ref) {
    if (ref.kind==='character') return '/characters/'+encodeURIComponent(ref.owner);
    return avatarFor(ref);
}
function favoriteRow(record) {
    const row=element('article','cam-saved-row');
    const open=button('',()=>openReader(record,{favorite:true}),'cam-saved-open');
    const title=element('span','cam-saved-title',favoriteTitle(record));
    const source=element('span','cam-saved-source');
    function updateLabels() {
        title.textContent=favoriteTitle(record);
        source.textContent=(record.title ? floorTitle(record)+' · ' : '')+archiveTitle(record);
    }
    updateLabels();
    open.append(title,source);
    const edit=button('',()=>{
        const form=element('form','cam-saved-edit');
        const input=element('input','cam-input');
        input.value=record.title || '';
        input.placeholder=floorTitle(record);
        input.setAttribute('aria-label','收藏名称');
        const save=element('button','cam-button cam-primary','保存');
        save.type='submit';
        function finish() { form.remove();open.hidden=false;edit.hidden=false; }
        form.append(input,save,button('取消',finish));
        form.addEventListener('submit',event=>{
            event.preventDefault();
            const value=input.value.trim();
            if(value) record.title=value;
            else delete record.title;
            saveSettings();
            updateLabels();
            finish();
        });
        open.hidden=true;edit.hidden=true;
        row.append(form);
        input.focus();
    },'cam-saved-pencil');
    edit.title='编辑收藏名称';
    edit.setAttribute('aria-label','编辑收藏名称');
    row.append(open,edit);
    return row;
}
function showFavorites() {
    const grouped=new Map();
    for (const record of favorites()) {
        const key=roleKey(record.ref);
        if (!grouped.has(key)) grouped.set(key,[]);
        grouped.get(key).push(record);
    }
    if (savedRole && !grouped.has(savedRole)) savedRole=null;
    const records=grouped.get(savedRole);
    beginView('favorites',records?.[0].ref.name || '收藏');
    if (records) {
        toolbar.prepend(button('角色列表',() => {savedRole=null;showFavorites();}));
        const list=element('div','cam-saved-list');
        for(const record of records) list.append(favoriteRow(record));
        body.append(list);
        return;
    }
    const grid=element('div','cam-character-grid');
    for (const [key,items] of grouped) {
        const ref=items[0].ref;
        const card=button('',() => {savedRole=key;showFavorites();},'cam-character');
        const photo=element('div','cam-polaroid-photo');
        const roleName=String(ref.name || '未知角色');
        const fallback=element('span','cam-photo-fallback',roleName.slice(0,1));
        fallback.setAttribute('aria-hidden','true');
        const image=element('img','cam-avatar');
        image.alt=''; image.loading='lazy';
        const url=avatarFor(ref);
        if (url) image.src=url;
        else image.hidden=true;
        image.addEventListener('error',()=>{image.hidden=true;});
        photo.append(fallback,image);
        const caption=element('div','cam-polaroid-caption');
        caption.append(element('span','cam-character-name',roleName),element('span','cam-character-count',items.length+' 条收藏'));
        card.append(photo,caption);
        grid.append(card);
    }
    body.append(grid);
    if (!grouped.size) body.append(element('p','cam-empty','还没有收藏'));
}
function download(blob,filename) {
    const url=URL.createObjectURL(blob);
    const link=element('a'); link.href=url; link.download=filename; link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
}
function labelFor(text,input) {
    const label=element('label','cam-field'); label.append(element('span','',text),input); return label;
}
function showExport() {
    beginView('export','导出聊天');
    const ref=currentRef();
    if (!ref) {notice('请先打开一个聊天');return;}
    const messages=context().chat.slice();
    const tags=element('input','cam-input'); tags.placeholder='thinking, status'; tags.value=settings().tags;
    const start=element('input','cam-input'); start.type='number'; start.min='0';start.max=String(Math.max(0,messages.length-1));start.value='0';
    const end=element('input','cam-input'); end.type='number';end.min='0';end.max=start.max;end.value=start.max;
    const checkbox=(label,checked) => {
        const input=element('input');input.type='checkbox';input.checked=checked;
        const wrapper=element('label','cam-check');wrapper.append(input,document.createTextNode(label));body.append(wrapper);return input;
    };
    body.append(labelFor('起始楼层',start),labelFor('结束楼层',end),labelFor('过滤标签及内容（逗号分隔）',tags));
    const contentOnly=checkbox('优先提取 <content> 正文（没有标签时保留原文）',false);
    const hidden=checkbox('包含隐藏楼层',true), floor=checkbox('保留楼层编号',true), name=checkbox('保留角色名',true), date=checkbox('保留时间',false);
    body.append(button('下载 TXT',() => {
        if (!currentMatches(ref)) {notice('当前聊天已切换，请返回并重新打开导出');return;}
        const a=Number(start.value),b=Number(end.value);
        if (!start.value || !end.value || !Number.isInteger(a)||!Number.isInteger(b)||a<0||b<a||b>=messages.length) {notice('请输入有效楼层范围');return;}
        const selectedTags=tags.value.split(/[,，\s]+/).map(tag=>tag.replace(/[<>/]/g,'')).filter(Boolean);
        settings().tags=tags.value;saveSettings();
        const text=exportText(messages,{start:a,end:b,tags:selectedTags,contentOnly:contentOnly.checked,hidden:hidden.checked,floor:floor.checked,name:name.checked,date:date.checked});
        download(new Blob(['\ufeff',text],{type:'text/plain;charset=utf-8'}),ref.name+'-'+ref.chat+'.txt');
    },'cam-primary'));
}
function showStats() {
    const signal=beginView('stats','聊天回顾');
    const scope=element('select','cam-input');
    for (const [value,label] of [['global','全局'],['character','指定角色']]) {
        const option=element('option','',label); option.value=value; scope.append(option);
    }
    const character=element('select','cam-input');
    character.setAttribute('aria-label','选择角色');
    const ctx=context();
    const chars=(ctx.characters ?? []).filter(item=>item?.avatar && item.avatar !== 'none').slice().sort((a,b)=>{
        const recent=value => typeof value === 'number' ? value : (Date.parse(value) || 0);
        return recent(b.date_last_chat)-recent(a.date_last_chat);
    });
    for (const item of chars) {
        const option=element('option','',item.name);
        option.value=JSON.stringify(['character',String(item.avatar)]); character.append(option);
    }
    const current=currentRef();
    if (current?.kind==='character') character.value=roleKey(current);
    character.hidden=true;
    scope.addEventListener('change',()=>{character.hidden=scope.value!=='character';});
    const start=button('开始统计',()=>runStats(scope.value==='character' ? character.value : null),'cam-primary');
    body.append(element('p','','选择统计范围'),scope,character,start);
    if (!chars.length) character.append(element('option','','没有可用角色'));
    async function runStats(selectedOwner) {
    if (scope.value==='character' && !selectedOwner) { notice('请选择角色'); return; }
    activeOperation?.abort();
    activeOperation=new AbortController();
    const signal=activeOperation.signal;
    body.replaceChildren();
    let failed=0,count=0;
    notice('正在读取聊天记录…');
    const progress = element('p','cam-empty','正在准备统计，请稍候…');
    body.append(progress);
    const parseDate = value => {
        try {
            const parsed=context().timestampToMoment?.(value);
            return parsed?.isValid?.() ? parsed.toDate() : new Date(value);
        } catch {
            return new Date(value);
        }
    };
    async function* scan() {
        for await (const archive of allArchives(signal,()=>failed++,selectedOwner)) {
            notice('正在统计 '+(++count)+' 个聊天');
            yield archive;
        }
    }
    try {
        const report=await calculateStats(scan(),new Date(),parseDate);
        if (signal.aborted) return;
        notice(failed?failed+' 个存档读取失败，统计为已读取存档的数据':'');
        body.replaceChildren();
        if (!report.floors) {body.append(element('p','cam-empty','还没有可统计的聊天'));return;}
        renderRecap(body,report,{element,button,download,numberFormat,avatarFor,photoFor:recapPhotoFor,selectedOwner,signal});
    } catch (error) { progress.remove(); presentError(error,signal); }
    }
}
let scheduled=false;
let refreshAllCrowns=false;
const pendingCrownRows=new Set();
function scheduleCrowns(rows = null) {
    if (rows === null) refreshAllCrowns=true;
    else for (const row of rows) pendingCrownRows.add(row);
    if (scheduled) return;
    scheduled=true;
    requestAnimationFrame(()=>{
        scheduled=false;
        const rowsToUpdate=refreshAllCrowns ? undefined : [...pendingCrownRows];
        refreshAllCrowns=false;
        pendingCrownRows.clear();
        updateCrowns(rowsToUpdate);
    });
}
let crownObserver=null;
let observedChat=null;
function observeCrownRows(chat) {
    if (chat===observedChat) return;
    crownObserver?.disconnect();
    observedChat=chat;
    if (!chat) return;
    crownObserver=new MutationObserver(mutations=>{
        const added=new Set();
        for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
                if (node instanceof Element && node.matches('.mes[mesid]')) added.add(node);
            }
            if ([...mutation.removedNodes].some(node=>node instanceof Element && node.matches('.mes[mesid]'))) scheduleCrowns();
        }
        if (added.size) scheduleCrowns(added);
    });
    crownObserver.observe(chat,{childList:true});
}
const managerViews = {
    search:showSearch,
    favorites:()=>{savedRole=null;showFavorites();},
    stats:showStats,
    export:showExport
};
function handleManagerEntry(event) {
    const entry = event.target.closest?.('#cam-menu-entry, #cam-settings-entry [data-cam-view]');
    if (!entry) return;
    if (event.type==='keydown' && (entry.id!=='cam-menu-entry' || !['Enter',' '].includes(event.key))) return;
    event.preventDefault();
    openManager(entry.id==='cam-menu-entry' ? undefined : managerViews[entry.dataset.camView]);
}
function ensureEntries() {
    const menu=document.querySelector('#extensionsMenu');
    if (menu && !menu.querySelector('#cam-menu-entry')) {
        const item=element('div','list-group-item flex-container flexGap5 interactable','聊天记录管理器');
        item.id='cam-menu-entry';
        item.tabIndex=0;item.setAttribute('role','button');
        menu.append(item);
    }
    const settingsPanel=document.querySelector('#extensions_settings');
    if (settingsPanel && !document.querySelector('#cam-settings-entry')) {
        const entry=element('div','extension_container');
        entry.id='cam-settings-entry';
        const drawer=element('div','inline-drawer wide100p');
        const toggle=element('div','inline-drawer-toggle inline-drawer-header');
        const title=element('b','','聊天记录管理器');
        const arrow=element('div','inline-drawer-icon fa-solid fa-circle-chevron-down down');
        toggle.append(title,arrow);
        const content=element('div','inline-drawer-content');
        const actions=element('div','cam-settings-actions');
        for (const [label,view] of [
            ['聊天搜索','search'],
            ['查看收藏','favorites'],
            ['聊天回顾','stats'],
            ['导出聊天','export']
        ]) {
            const action=element('button','menu_button',label);
            action.type='button';
            action.dataset.camView=view;
            actions.append(action);
        }
        content.append(actions);
        drawer.append(toggle,content);
        entry.append(drawer);
        settingsPanel.append(entry);
    }
}
function init() {
    document.addEventListener('click',handleManagerEntry,true);
    document.addEventListener('keydown',handleManagerEntry,true);
    ensureEntries();
    const chat=document.querySelector('#chat');
    if (chat) observeCrownRows(chat);
    const {eventSource,eventTypes}=context();
    if (eventTypes.APP_INITIALIZED) eventSource.on(eventTypes.APP_INITIALIZED,()=>{
        ensureEntries();scheduleCrowns();
    });
    for (const type of ['CHAT_CHANGED','MESSAGE_EDITED','MESSAGE_DELETED','MESSAGE_SWIPED']) {
        if(eventTypes[type])eventSource.on(eventTypes[type],()=>{
            scheduleCrowns();
            if(type==='CHAT_CHANGED') {
                observeCrownRows(document.querySelector('#chat'));
                if(!dialog.hidden) syncSearchScope();
            }
        });
    }
    for (const type of ['USER_MESSAGE_RENDERED','CHARACTER_MESSAGE_RENDERED','MESSAGE_UPDATED']) {
        if (eventTypes[type]) eventSource.on(eventTypes[type],messageId=>{
            if (!Number.isInteger(Number(messageId))) return;
            const row=document.querySelector('#chat .mes[mesid="'+Number(messageId)+'"]');
            if (row) scheduleCrowns([row]);
        });
    }
    if (eventTypes.CHAT_RENAMED) eventSource.on(eventTypes.CHAT_RENAMED,event=>{
        if (!event?.oldFileName || !event?.newFileName) return;
        const kind=event.groupId!=null?'group':'character';
        const owner=String(event.groupId??event.avatarId);
        let changed=false;
        for (const record of favorites()) {
            if (record.ref.kind===kind && record.ref.owner===owner && record.ref.chat===bareChatId(event.oldFileName)) {
                record.ref.chat=bareChatId(event.newFileName);changed=true;
            }
        }
        if (changed) saveSettings();
        scheduleCrowns();
    });
    scheduleCrowns();
}
init();
