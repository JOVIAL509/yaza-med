import { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import './pdfReader.css';

GlobalWorkerOptions.workerSrc = workerUrl;

export default function PdfReader({ data, name, onClose }) {
  const canvas = useRef(null);
  const container = useRef(null);
  const [document, setDocument] = useState(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(() => window.innerWidth <= 640 ? 1.1 : 1);
  const [width, setWidth] = useState(600);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState([]);
  const [matchIndex, setMatchIndex] = useState(0);

  useEffect(() => {
    let live = true;
    const task = getDocument({ data: data.slice() });
    task.promise.then(pdf => { if (live) setDocument(pdf); }).catch(() => {
      if (live) setError('This PDF could not be displayed. You can download it below.');
    });
    return () => { live = false; void task.destroy(); };
  }, [data]);

  const download = () => {
    const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
    const link = window.document.createElement('a');
    link.href = url;
    link.download = name;
    window.document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(entries => setWidth(entries[0].contentRect.width));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!document || !canvas.current) return;
    let live = true;
    let rendering;
    document.getPage(page).then(pdfPage => {
      if (!live || !canvas.current) return;
      const base = pdfPage.getViewport({ scale: 1 });
      const viewport = pdfPage.getViewport({ scale: Math.max(0.2, (width - 24) / base.width) * zoom });
      const ratio = window.devicePixelRatio || 1;
      const el = canvas.current;
      el.width = Math.floor(viewport.width * ratio);
      el.height = Math.floor(viewport.height * ratio);
      el.style.width = `${viewport.width}px`;
      el.style.height = `${viewport.height}px`;
      rendering = pdfPage.render({ canvas: el, canvasContext: el.getContext('2d'), viewport, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0] });
      return rendering.promise;
    }).catch(err => { if (live && err.name !== 'RenderingCancelledException') setError('This page could not be displayed.'); });
    return () => { live = false; rendering?.cancel(); };
  }, [document, page, width, zoom]);

  const search = async event => {
    event.preventDefault();
    if (!document || !query.trim()) return;
    try {
      const found = [];
      for (let n = 1; n <= document.numPages; n++) {
        const content = await (await document.getPage(n)).getTextContent();
        if (content.items.map(item => item.str || '').join(' ').toLowerCase().includes(query.trim().toLowerCase())) found.push(n);
      }
      setMatches(found); setMatchIndex(0);
      if (found.length) setPage(found[0]);
    } catch { setError('Could not search this PDF.'); }
  };

  return <div className="modal-backdrop" onClick={onClose}>
    <article className="reader-modal pdf-reader" onClick={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-label={name}>
      <button className="modal-close" onClick={onClose} aria-label="Close PDF reader">×</button>
      <h2>{name}</h2>
      <div className="pdf-toolbar">
        <button className="button-outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span>{page} / {document?.numPages || '…'}</span>
        <button className="button-outline" disabled={!document || page >= document.numPages} onClick={() => setPage(page + 1)}>Next</button>
        <button className="button-outline" onClick={() => setZoom(Math.max(0.5, zoom - 0.25))} aria-label="Zoom out">−</button>
        <button className="button-outline" onClick={() => setZoom(Math.min(3, zoom + 0.25))} aria-label="Zoom in">+</button>
        <button type="button" className="button-primary" onClick={download}>Download</button>
      </div>
      <form className="pdf-toolbar pdf-search-controls" onSubmit={search}>
        <input aria-label="Search PDF" placeholder="Search within PDF" value={query} onChange={event => setQuery(event.target.value)} />
        <button className="button-outline" disabled={!document}>Find</button>
        {matches.length > 0 && <><span>{matchIndex + 1} / {matches.length} pages</span><button type="button" className="button-outline" onClick={() => { const i = (matchIndex + 1) % matches.length; setMatchIndex(i); setPage(matches[i]); }}>Next match</button></>}
      </form>
      {error && <p role="alert">{error}</p>}
      <div className="pdf-page-area" ref={container}>{!document && !error && <p>Loading PDF…</p>}<canvas ref={canvas} aria-label={`PDF page ${page}`} /></div>
    </article>
  </div>;
}
