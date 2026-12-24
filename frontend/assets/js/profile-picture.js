/* Shared profile picture editor for every authenticated page. */
const PaperTrailProfile = (() => {
  let account, dialog, preview, fileInput, status, save, remove, pending;
  const valid = value => typeof value === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value);
  function paint(element, picture, fullName = account?.full_name) {
    if (!element) return;
    element.replaceChildren();
    if (valid(picture)) {
      const image = document.createElement('img');
      image.src = picture; image.alt = '';
      image.addEventListener('error', () => paint(element, null, fullName), {once: true});
      element.append(image);
    } else {
      element.textContent = (fullName || 'P').trim().split(/\s+/).slice(0,2).map(x => x[0]).join('').toUpperCase() || 'P';
    }
  }
  // Use the same renderer for member cards and comment authors.
  function paintUser(element, user) {
    element.dataset.avatarUserId = String(user.user_id);
    const current = account && String(account.user_id) === String(user.user_id) ? account : user;
    paint(element, current.profile_picture, current.full_name);
  }
  function refresh() {
    paint(document.getElementById('sidebar-avatar'), account.profile_picture);
    paint(document.getElementById('topbar-avatar'), account.profile_picture);
    document.querySelectorAll('[data-avatar-user-id]').forEach(element => {
      if (element.dataset.avatarUserId === String(account.user_id)) paint(element, account.profile_picture, account.full_name);
    });
  }
  function open() {
    pending = null; fileInput.value = ''; status.textContent = ''; save.disabled = true;
    remove.disabled = !account.profile_picture; paint(preview, account.profile_picture); dialog.showModal();
  }
  function init(user) {
    account = user; refresh();
    if (dialog) return;
    const avatar = document.getElementById('sidebar-avatar');
    if (!avatar) return;
    avatar.setAttribute('role','button'); avatar.tabIndex = 0; avatar.setAttribute('aria-label','Change profile picture');
    avatar.classList.add('pt-avatar-edit'); avatar.title = 'Change profile picture';
    avatar.addEventListener('click', open);
    avatar.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    dialog = document.createElement('dialog'); dialog.className = 'pt-profile-dialog';
    dialog.innerHTML = `<h2 id="pt-profile-title">Change profile picture</h2><p>Choose a JPG, PNG or WebP image up to 2 MB.</p><div class="pt-profile-preview" aria-label="Picture preview"></div><label for="pt-profile-file">Choose image</label><input id="pt-profile-file" type="file" accept="image/jpeg,image/png,image/webp"><p class="pt-profile-status" role="status" aria-live="polite"></p><div class="pt-profile-actions"><button type="button" data-action="remove">Remove photo</button><button type="button" data-action="cancel">Cancel</button><button type="button" data-action="save">Save changes</button></div>`;
    dialog.setAttribute('aria-labelledby','pt-profile-title'); document.body.append(dialog);
    preview = dialog.querySelector('.pt-profile-preview'); fileInput = dialog.querySelector('input'); status = dialog.querySelector('[role=status]');
    save = dialog.querySelector('[data-action=save]'); remove = dialog.querySelector('[data-action=remove]');
    const cancel = dialog.querySelector('[data-action=cancel]'); cancel.onclick = () => dialog.close();
    let busy = false, selection = 0;
    dialog.addEventListener('cancel', e => { if (busy) e.preventDefault(); });
    fileInput.onchange = async () => {
      const current = ++selection; pending = null; save.disabled = true; status.textContent = ''; paint(preview, account.profile_picture);
      const file = fileInput.files[0]; if (!file) return;
      if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 2*1024*1024) { status.textContent = 'Choose a JPG, PNG or WebP image up to 2 MB.'; return; }
      try {
        const reader = new FileReader();
        const data = await new Promise((resolve,reject) => { reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });
        const image = new Image(); image.src = data; await image.decode();
        if (current !== selection || !dialog.open) return;
        if (image.naturalWidth * image.naturalHeight > 16000000) throw new Error('Image dimensions are too large.');
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
        const context = canvas.getContext('2d'); const side = Math.min(image.naturalWidth,image.naturalHeight);
        context.fillStyle = '#ffffff'; context.fillRect(0,0,256,256);
        context.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,256,256);
        const picture = canvas.toDataURL('image/jpeg',0.85); pending = picture.split(',')[1]; paint(preview,picture); save.disabled = false;
      } catch (error) { if (current === selection) status.textContent = 'Could not read this image. Try another photo.'; }
    };
    async function update(deleting) {
      if (busy || (!deleting && !pending)) return;
      busy = true; save.disabled = remove.disabled = cancel.disabled = fileInput.disabled = true; status.textContent = 'Updating…';
      try {
        const result = deleting ? await PaperTrailAPI.delete('/users/me/profile-picture') : await PaperTrailAPI.put('/users/me/profile-picture',{image:pending});
        account.profile_picture = result.profile_picture; refresh(); dialog.close();
      } catch (error) { status.textContent = error.message; }
      finally { busy = false; cancel.disabled = fileInput.disabled = false; save.disabled = !pending; remove.disabled = !account.profile_picture; }
    }
    save.onclick = () => update(false); remove.onclick = () => update(true);
    dialog.addEventListener('close', () => { selection++; avatar.focus(); });
  }
  return {init, paintUser};
})();
