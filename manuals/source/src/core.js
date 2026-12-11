import {zipSync,unzipSync,strToU8,strFromU8} from './fflate.js';
export const FORMAT='kurashi-manuals';
export function initial(){return {format:FORMAT,version:1,revision:0,products:[],settings:{sort:'manual'},files:{},exportedAt:''};}
const fail=m=>{throw Error(m)};
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
export function safeUrl(s,attachment=false){if(s===undefined||s===null||s==='')return '';if(typeof s!=='string')fail('URLは文字列で指定してください');if(attachment&&/^attachment:[a-zA-Z0-9_-]{1,100}$/.test(s))return s;let u;try{u=new URL(s)}catch{fail('正しいURLを入力してください')}if(!['https:','http:'].includes(u.protocol)||u.username||u.password)fail('http・httpsのURLを入力してください');if(/\.chatgpt\.site$/.test(u.hostname)&&u.pathname==='/api/files')fail('元サイトの添付ファイルが含まれています．PDF込みの移行ZIPを使ってください');return u.href;}
export function normalise(p){
 if(!plain(p))fail('製品データの形式が正しくありません');
 const x={category:'',name:'',manufacturer:'',model:'',aliases:'',sourceUrl:'',rakuten:'',amazon:'',notes:'',status:'pending',manuals:[],parts:[],favorite:false,updatedAt:'',...p};
 if(typeof x.id!=='string'||!x.id||x.id.length>120)fail('製品IDが不正です');
 for(const k of ['category','name','manufacturer','model','aliases','notes'])if(typeof x[k]!=='string'||x[k].length>100000)fail(k+'の形式を確認してください');
 if(!x.category.trim())fail('製品名（呼び名）を入力してください');
 for(const k of ['sourceUrl','rakuten','amazon'])x[k]=safeUrl(x[k]);
 if(!['pending','ready'].includes(x.status))fail('登録状況が不正です');
 if(typeof x.favorite!=='boolean'||typeof x.updatedAt!=='string')fail('設定・更新日時が不正です');
 if(x.deletedAt!==undefined&&typeof x.deletedAt!=='string')fail('削除状態が不正です');
 if(x.photo&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\r\n]+$/.test(x.photo))fail('写真はPNG・JPEG・WebPの画像本体を含めてください');
 if(!Array.isArray(x.manuals)||!Array.isArray(x.parts)||x.manuals.length>100||x.parts.length>100)fail('説明書・部品の配列が不正です');
 x.manuals=x.manuals.map(m=>{if(!plain(m)||typeof m.title!=='string'||!m.title.trim()||!m.url)fail('説明書の名前とURLを入力してください');return {...m,url:safeUrl(m.url,true),source:safeUrl(m.source),checkedAt:m.checkedAt||''}});
 x.parts=x.parts.map(p=>{if(!plain(p)||typeof p.name!=='string'||!p.name.trim()||typeof p.model!=='string')fail('部品名を入力してください');if(!['confirmed','unverified'].includes(p.compatibility))fail('部品の適合状態が不正です');if(p.compatibility==='confirmed'&&(!p.source||!/^\d{4}-\d{2}-\d{2}$/.test(p.checkedAt)))fail('適合確認済みには公式の確認元URLと確認日が必要です');return {...p,source:safeUrl(p.source),rakuten:safeUrl(p.rakuten),amazon:safeUrl(p.amazon)}});
 return x;
}
export function validateState(s){if(!plain(s)||s.format!==FORMAT||s.version!==1||!Array.isArray(s.products)||s.products.length>10000||!plain(s.files)||!plain(s.settings))fail('対応するバックアップ形式ではありません');
 const ids=new Set();s.products=s.products.map(normalise);for(const p of s.products){if(ids.has(p.id))fail('製品IDが重複しています');ids.add(p.id);for(const m of p.manuals){if(m.url.startsWith('attachment:')&&!s.files[m.url.slice(11)])fail('説明書のPDF本体が不足しています：'+m.title)}}
 for(const [id,f]of Object.entries(s.files)){if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||!plain(f)||!(f.bytes instanceof Uint8Array)||f.bytes.length>30*1024*1024||strFromU8(f.bytes.slice(0,5))!=='%PDF-')fail('PDFファイルが不正です');}
 return s;
}
export function searchKey(s){return String(s).normalize('NFKC').toLowerCase().replace(/髭剃り|ひげそり|髭そり/g,'シェーバー').replace(/[\s　-]/g,'');}
export function matches(p,q){const key=searchKey(q.replace(/説明書|見せて|みせて|教えて|おしえて|対応する|替え刃|替刃|交換部品|を|の/g,''));return searchKey([p.category,p.name,p.model,p.manufacturer,p.aliases,p.notes,...p.parts.map(x=>x.name+' '+x.model)].join(' ')).includes(key);}
export async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('')}
export async function encodeBackup(state){validateState(structuredClone(state));const files={};const manifest={...state,exportedAt:new Date().toISOString(),files:{}};for(const [id,f]of Object.entries(state.files)){const path='files/'+id+'.pdf';manifest.files[id]={name:f.name||'説明書.pdf',type:'application/pdf',path,size:f.bytes.length,sha256:await digest(f.bytes)};files[path]=f.bytes;}files['manifest.json']=strToU8(JSON.stringify(manifest,null,2));return zipSync(files,{level:0});}
export async function decodeBackup(bytes){if(bytes.length>250*1024*1024)fail('バックアップは250MBまでです');let total=0;const fileMap=unzipSync(bytes,{filter:file=>{total+=file.originalSize;if(total>250*1024*1024)fail('展開後の容量が250MBを超えています');if(file.originalSize>30*1024*1024)fail('バックアップ内のファイルが大きすぎます');return true}});if(Object.keys(fileMap).length>5000)fail('ファイルが多すぎます');if(!fileMap['manifest.json'])fail('manifest.jsonが見つかりません');const s=JSON.parse(strFromU8(fileMap['manifest.json']));if(!plain(s.files))fail('ファイル一覧が不正です');for(const [id,f]of Object.entries(s.files)){if(!plain(f)||f.path!=='files/'+id+'.pdf'||!fileMap[f.path])fail('PDFが不足しています');const b=fileMap[f.path];if(b.length!==f.size||await digest(b)!==f.sha256)fail('PDFの検証に失敗しました：'+f.name);s.files[id]={name:f.name,type:'application/pdf',bytes:b};}return validateState(s);}
export function decodeJSON(text){const data=JSON.parse(text);if(Array.isArray(data))return {format:'kurashi-manuals-update',version:1,products:data,files:{},settings:{}};if(data.format==='kurashi-manuals-update'&&data.version===1&&Array.isArray(data.products))return {...data,files:{},settings:{}};if(data.format===FORMAT&&data.version===1){if(Object.keys(data.files||{}).length)fail('PDFを含むデータはZIPで読み込んでください');return {...data,files:{},settings:data.settings||{}}}fail('製品配列または対応するJSONを選んでください');}
export function planImport(current,incoming,mode){
 if(!incoming||!Array.isArray(incoming.products)||incoming.products.length>10000)fail('製品の配列が不正です');const result=mode==='replace'?initial():structuredClone(current);const seen=new Set();let added=0,updated=0;
 for(const raw of incoming.products){if(!plain(raw))fail('製品データが不正です');const id=raw.id||crypto.randomUUID();if(seen.has(id))fail('読み込む製品IDが重複しています');seen.add(id);const index=result.products.findIndex(p=>p.id===id);const p=normalise({...index>=0?result.products[index]:{},...raw,id});if(index<0){result.products.push(p);added++}else{result.products[index]=p;updated++}}
 result.files={...result.files,...incoming.files};if(incoming.format===FORMAT)result.settings={...result.settings,...incoming.settings};validateState(result);return {state:result,added,updated,pdfs:Object.keys(incoming.files||{}).length,photos:incoming.products.filter(p=>p.photo).length,baseRevision:current.revision};
}
