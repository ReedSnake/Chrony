import { useEffect,useRef,useState } from 'react';
import { TablerIcon } from '../../components/layout/TablerIcon';
import { useLocale } from '../../i18n/LocaleProvider';
import { applicationContainer } from '../../app/applicationContainer';
import './event-attachments.css';

const MAX_BYTES=5*1024*1024;
const MAX_FILES=3;
const ACCEPT='.jpg,.jpeg,.png,.webp,.gif,.pdf,.txt,.csv,.zip,.docx,.xlsx,.pptx';
const imageType=name=>({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif'})[name.split('.').pop().toLowerCase()];
const read=file=>new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result).split(',')[1]);
  reader.onerror=reject;
  reader.readAsDataURL(file);
});
const displaySize=size=>size>=1024*1024?(size/(1024*1024)).toFixed(1)+' MB':Math.max(1,Math.ceil(size/1024))+' KB';

export function EventAttachments({items=[],onChange,onReading,event,disabled=false,readOnly=false}) {
  const {t}=useLocale();
  const input=useRef(null);
  const lock=useRef(false);
  const root=useRef(null), previewDialog=useRef(null), alive=useRef(true);
  const [preview,setPreview]=useState(null);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{if(!preview)return;const dialog=previewDialog.current;if(dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close();if(preview.url.startsWith('blob:'))URL.revokeObjectURL(preview.url);};},[preview]);
  const [reading,setReading]=useState(false);
  const [downloading,setDownloading]=useState(null);
  const [error,setError]=useState('');
  async function add(e){
    const selected=Array.from(e.target.files||[]);
    e.target.value='';
    await addFiles(selected);
  }
  async function addFiles(selected){
    if(!selected.length||lock.current||disabled||readOnly)return;
    setError('');
    const valid=selected.every(file=>file.size>0&&file.name.length<=200&&ACCEPT.split(',').some(ext=>file.name.toLowerCase().endsWith(ext)));
    if(!valid||items.length+selected.length>MAX_FILES||[...items,...selected].reduce((sum,file)=>sum+file.size,0)>MAX_BYTES){setError(t('eventAttachments.limitError'));return;}
    lock.current=true;setReading(true);onReading?.(true);
    try {
      const additions=await Promise.all(selected.map(async file=>({key:crypto.randomUUID(),name:file.name,size:file.size,data:await read(file)})));
      if(alive.current)onChange([...items,...additions]);
    }catch{setError(t('eventAttachments.readError'));}
    finally{lock.current=false;if(alive.current){setReading(false);onReading?.(false);}}
  }
  useEffect(()=>{
    if(readOnly||disabled)return;
    function paste(e){const form=root.current?.closest('form');if(!form||!form.contains(e.target))return;const files=Array.from(e.clipboardData?.files||[]);if(files.length){e.preventDefault();void addFiles(files);}}
    document.addEventListener('paste',paste);return()=>document.removeEventListener('paste',paste);
  });
  async function view(file){
    if(downloading)return;
    const mime=imageType(file.name)||(file.name.toLowerCase().endsWith('.pdf')?'application/pdf':null);
    if(!mime)return;
    setDownloading(file.id||file.key);setError('');
    try {
      let blob;
      if(file.data){const raw=atob(file.data);blob=new Blob([Uint8Array.from(raw,c=>c.charCodeAt(0))],{type:mime});}
      else if(file.id&&event){const result=await applicationContainer.calendarService.downloadAttachment(event.calendarId,event.id,file.id);blob=new Blob([result],{type:mime});}
      if(blob&&alive.current)setPreview({url:URL.createObjectURL(blob),mime,name:file.name});
    }catch{setError(t('eventAttachments.downloadError'));}
    finally{setDownloading(null);}
  }
  async function download(file){
    if(!file.id||!event||downloading)return;
    setDownloading(file.id);setError('');
    try {
      const blob=await applicationContainer.calendarService.downloadAttachment(event.calendarId,event.id,file.id);
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');link.href=url;link.download=file.name;document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),10000);
    }catch{setError(t('eventAttachments.downloadError'));}
    finally{setDownloading(null);}
  }
  if(readOnly&&!items.length&&!event?.isOccurrence)return null;
  return <section ref={root} className="event-attachments" onDragOver={e=>{if(!readOnly&&!disabled&&Array.from(e.dataTransfer.types).includes("Files")){e.preventDefault();e.dataTransfer.dropEffect="copy";}}} onDrop={e=>{if(!readOnly&&!disabled&&e.dataTransfer.files.length){e.preventDefault();void addFiles(Array.from(e.dataTransfer.files));}}}>
    <div className="event-attachments-heading">
      <span><TablerIcon name="paperclip" size={17}/>{t('eventAttachments.title')}{items.length>0&&<small>{items.length}</small>}</span>
      {!readOnly&&<button className="event-attachment-add" type="button" disabled={disabled||reading||items.length>=MAX_FILES} onClick={()=>input.current?.click()}><TablerIcon name="plus" size={15}/>{t(reading?'common.loading':'eventAttachments.add')}</button>}
    </div>
    {!readOnly&&<input ref={input} hidden type="file" accept={ACCEPT} multiple onChange={add} disabled={disabled||reading}/>}
    {!readOnly&&<small className="event-attachment-hint">{t('dashboardPolish.dropFiles')}</small>}
    {items.length>0&&<div className="event-attachment-list">{items.map(file=><div className="event-attachment-row" key={file.id||file.key}>
      {file.data&&imageType(file.name)?<img alt="" src={'data:'+imageType(file.name)+';base64,'+file.data}/>:<span className="event-attachment-icon"><TablerIcon name="file" size={19}/></span>}
      <div className="event-attachment-name"><strong title={file.name}>{file.name}</strong><small>{displaySize(file.size)}</small></div>
      {(imageType(file.name)||file.name.toLowerCase().endsWith('.pdf'))&&<button type="button" aria-label={t('dashboardPolish.preview')+' '+file.name} title={t('dashboardPolish.preview')} disabled={Boolean(downloading)} onClick={()=>void view(file)}><TablerIcon name="eye" size={17}/></button>}
      {file.id&&<button type="button" title={t('eventAttachments.download')} aria-label={t('eventAttachments.download')+' '+file.name} onClick={()=>void download(file)} disabled={Boolean(downloading)}><TablerIcon name="download" size={17}/></button>}
      {!readOnly&&<button type="button" title={t('eventAttachments.remove')} aria-label={t('eventAttachments.remove')+' '+file.name} disabled={disabled||reading} onClick={()=>{onChange(items.filter(a=>a!==file));setError('');}}><TablerIcon name="x" size={16}/></button>}
    </div>)}</div>}
    {readOnly&&event?.isOccurrence&&onChange&&<p className="event-attachment-hint">{t('eventAttachments.seriesHint')}</p>}
    {error&&<p className="event-attachment-error" role="alert">{error}</p>}
    {preview&&<dialog ref={previewDialog} className="attachment-preview-dialog" aria-label={preview.name} onCancel={e=>{e.preventDefault();e.stopPropagation();setPreview(null);}}><header><strong>{preview.name}</strong><button type="button" aria-label={t('calendarView.event.close')} onClick={()=>setPreview(null)}><TablerIcon name="x" size={20}/></button></header>{preview.mime.startsWith('image/')?<img src={preview.url} alt={preview.name}/>:<iframe src={preview.url} sandbox="" title={preview.name}/>}<a href={preview.url} download={preview.name}>{t('eventAttachments.download')}</a></dialog>}
  </section>;
}
