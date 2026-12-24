/* Format citations without inventing missing publication details. */
function citationName(author, ieee) {
  if (author.name || author.literal) return author.name || author.literal;
  const initials = (author.given || '').split(/\s+/).filter(Boolean).map(n => n[0] + '.').join(' ');
  return ieee ? [initials, author.family].filter(Boolean).join(' ') : [author.family, initials].filter(Boolean).join(', ');
}
// New styles use the same metadata, with distinct bibliography conventions.
function extendedCitation(p, style) {
  const list = (p.authors || []).filter(a => a.name || a.literal || a.family || a.given);
  const full = (a, reversed) => a.name || a.literal || (reversed
    ? [a.family, a.given].filter(Boolean).join(', ')
    : [a.given, a.family].filter(Boolean).join(' '));
  const initial = a => a.name || a.literal || [a.family, (a.given || '').split(/[\s-]+/).filter(Boolean).map(n => n[0].toUpperCase()).join('')].filter(Boolean).join(' ');
  const join = (names, last = ' and ') => names.length > 1 ? names.slice(0,-1).join(', ') + last + names[names.length-1] : names[0] || '';
  const sentence = text => !text ? '' : /[.!?]$/.test(text) ? text : text + '.';
  const title = (p.title || 'Untitled').trim();
  const article = p.publication_type === 'journal-article' || p.publication_type === 'proceedings-article' || p.publication_type === 'book-chapter';
  const venue = p.container || '';
  const year = p.publication_year ? String(p.publication_year) : '';
  const url = p.doi ? 'https://doi.org/' + p.doi : p.original_link || '';
  const pages = p.page || p['article-number'] || '';
  const pageLabel = pages && (p.page ? (/[-–]/.test(p.page) ? 'pp. ' : 'p. ') : 'article ') + pages;
  const volume = p.volume ? p.volume + (p.issue ? '(' + p.issue + ')' : '') : p.issue ? 'no. ' + p.issue : '';
  const quoted = '“' + sentence(title) + '”';
  const publisher = !article && p.publisher && p.publisher !== venue ? p.publisher : '';
  if (style === 'MLA 9') {
    const names = list.map((a,i) => full(a,i === 0));
    const authors = names.length > 2 ? names[0] + ', et al.' : join(names, ', and ');
    return [sentence(authors), article ? quoted : sentence(title), sentence([venue, publisher, p.volume && 'vol. ' + p.volume, p.issue && 'no. ' + p.issue, year, pageLabel, url].filter(Boolean).join(', '))].filter(Boolean).join(' ');
  }
  if (style === 'Chicago (author-date)') {
    const names = list.map((a,i) => full(a,i === 0));
    const authors = names.length > 6 ? names.slice(0,3).join(', ') + ', et al.' : join(names, names.length > 2 ? ', and ' : ' and ');
    const chicagoVolume = p.volume ? p.volume + (p.issue ? ' (' + p.issue + ')' : '') : p.issue ? 'no. ' + p.issue : '';
    const publication = [venue, chicagoVolume].filter(Boolean).join(' ') + (pages ? (venue || chicagoVolume ? ': ' : '') + pages : '');
    return [sentence(authors), sentence(year || 'n.d.'), article ? quoted : sentence(title), sentence([publication,publisher].filter(Boolean).join(', ')), sentence(url)].filter(Boolean).join(' ');
  }
  if (style === 'Harvard') {
    const names = list.map(a => citationName(a,false));
    const authors = join(names);
    const publication = [venue, volume, pageLabel, publisher].filter(Boolean).join(', ');
    return [authors ? authors + ' (' + (year || 'no date') + ')' : '(' + (year || 'no date') + ')', article ? '‘' + title.replace(/[.]$/, '') + '’,' : sentence(title), sentence(publication), url ? 'Available at: ' + url : ''].filter(Boolean).join(' ');
  }
  // Vancouver: full journal name when an official abbreviation is unavailable.
  const names = list.map(initial);
  const authors = names.length > 6 ? names.slice(0,6).join(', ') + ', et al.' : names.join(', ');
  const details = (year || '') + (volume ? (year ? ';' : '') + volume : '') + (pages ? (year || volume ? ':' : '') + pages : '');
  return '1. ' + [sentence(authors), sentence(title), sentence(venue), sentence(publisher), sentence(details), p.doi ? 'doi: ' + p.doi + '.' : url ? 'Available from: ' + url : ''].filter(Boolean).join(' ');
}
function formatCitation(p, style) {
  if (style !== 'APA 7' && style !== 'IEEE') return extendedCitation(p, style);
  const ieee = style === 'IEEE';
  const names = (p.authors || []).map(a => citationName(a, ieee)).filter(Boolean);
  let authors = names.join(', ');
  if (ieee && names.length > 6) authors = names[0] + ' et al.';
  else if (!ieee && names.length > 20) authors = names.slice(0,19).join(', ') + ', … ' + names[names.length-1];
  else if (names.length > 1) authors = names.slice(0,-1).join(', ') + (ieee ? ' and ' : ', & ') + names[names.length-1];
  const title = (p.title || 'Untitled').trim();
  const sentence = text => /[.!?]$/.test(text) ? text : text + '.';
  const year = p.publication_year || 'n.d.';
  const url = p.doi ? 'https://doi.org/' + p.doi : p.original_link || '';
  const pages = p.page || p['article-number'];
  const journal = p.publication_type === 'journal-article';
  const container = p.container || '';
  if (ieee) {
    const fields = [authors, journal || container ? '“' + title + '”' : title, container,
      p.volume && 'vol. ' + p.volume, p.issue && 'no. ' + p.issue,
      pages && (p.page ? 'pp. ' : 'Art. no. ') + pages, !journal && p.publisher, year].filter(Boolean);
    return '[1] ' + sentence(fields.join(', ').replace(/”,/g, ',”')) + (p.doi ? ' doi: ' + p.doi + '.' : url ? ' [Online]. Available: ' + url : '');
  }
  const volume = p.volume ? p.volume + (p.issue ? '(' + p.issue + ')' : '') : '';
  const publication = [container, volume, pages && (p.page ? pages : 'Article ' + pages), !journal && p.publisher].filter(Boolean).join(', ');
  return sentence(authors ? sentence(authors) + ' (' + year + '). ' + title : sentence(title) + ' (' + year + ')') + (publication ? ' ' + sentence(publication) : '') + (url ? ' ' + url : '');
}
function citationButton(paper) {
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'btn btn-outline-secondary'; button.textContent = 'Cite paper';
  button.addEventListener('click', async () => {
    const dialog = document.createElement('dialog');
    dialog.className = 'pt-citation-dialog';
    dialog.innerHTML = '<h2>Generate citation</h2><p role="status">Loading publication metadata…</p><label>Format <select class="form-select"><option>APA 7</option><option>IEEE</option><option>MLA 9</option><option>Chicago (author-date)</option><option>Harvard</option><option>Vancouver</option></select></label><textarea class="form-control" rows="7" aria-label="Generated citation (editable)"></textarea><div class="mt-3"><button class="btn btn-primary" disabled>Copy citation</button> <button class="btn btn-outline-secondary">Close</button></div>';
    document.body.append(dialog);
    const [copy, close] = dialog.querySelectorAll('button');
    const status = dialog.querySelector('p'), select = dialog.querySelector('select'), output = dialog.querySelector('textarea');
    close.onclick = () => dialog.close(); dialog.addEventListener('close', () => dialog.remove());
    dialog.showModal();
    try {
      const data = await PaperTrailAPI.get('/citations/' + paper.paper_id);
      const render = () => { output.value = formatCitation(data, select.value); copy.textContent = 'Copy citation'; };
      select.onchange = render; render(); copy.disabled = false;
      status.textContent = data.source + '. Plain-text draft: edit missing fields or author names below. Check title capitalization and apply required italics in your document. IEEE and Vancouver numbering starts at 1. Harvard uses a general author-date variant; verify your institution’s rules. Vancouver may require an official journal abbreviation.';
      copy.onclick = async () => { try { await navigator.clipboard.writeText(output.value); copy.textContent = 'Copied!'; } catch { output.select(); status.textContent = 'Press Ctrl+C to copy the selected citation.'; } };
    } catch (error) { status.textContent = error.message; }
  });
  return button;
}
