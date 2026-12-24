/* Refresh project-level statistics from the protected progress endpoint. */
async function loadProjectProgress() {
  const panel = document.getElementById('research-progress');
  const status = panel.querySelector('[role=status]');
  const body = panel.querySelector('.progress-content');
  status.textContent = 'Loading progress…';
  try {
    const data = await PaperTrailAPI.get(`/progress/${projectId}`);
    body.replaceChildren();
    const stats = document.createElement('div'); stats.className = 'pt-progress-stats';
    for (const [label, value] of [['Total papers',data.total_papers],['Completed reviews',data.completed],['Pending assignments',data.pending],['Unassigned papers',data.unassigned_papers],['Total assignments',data.total],['In progress',data.in_progress]]) {
      const tile = document.createElement('div'); tile.append(detailText('strong','',value),detailText('span','',label)); stats.append(tile);
    }
    body.append(stats, detailText('h3','mt-3',`Overall completion: ${data.percent}%`));
    const bar = document.createElement('progress'); bar.max=100; bar.value=data.percent; bar.setAttribute('aria-label','Overall completion'); body.append(bar);
    body.append(detailText('p','',data.total ? `${data.completed} of ${data.total} assignments completed.` : 'No assignments yet.'));
    body.append(detailText('h3','mt-3','Member progress'));
    for (const m of data.members) {
      const row = document.createElement('div'); row.className='pt-progress-member';
      row.append(detailText('strong','',`${m.full_name} (${m.role})`),detailText('p','',`${m.completed}/${m.total} completed · ${m.in_progress} in progress · ${m.not_started} not started · ${m.pending} pending`));
      const meter = document.createElement('progress'); meter.max=100; meter.value=m.percent; meter.setAttribute('aria-label',m.full_name+' completion'); row.append(meter,detailText('span','',m.total ? `${m.percent}%` : 'No assignments')); body.append(row);
    }
    status.textContent = 'Progress reflects the latest saved assignment statuses.';
  } catch(error) { body.replaceChildren(); status.textContent = error.message; }
}
document.getElementById('refresh-progress').addEventListener('click',loadProjectProgress);
window.addEventListener('focus',()=>{if(currentProject) loadProjectProgress();});
