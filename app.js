/* Galeri Perkahwinan Haiqal & Farhanah — Firebase compat SDK */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const state = { auth: null, db: null, storage: null, unsubscribe: null, file: null, photos: [], selected: null, busy: false };
  const MAX_FILE = 15 * 1024 * 1024;
  const MAX_STORAGE = 8 * 1024 * 1024;
  const urlCache = new Map();

  const setStatus = (id, message, error = false) => {
    const el = $(id); el.textContent = message || ''; el.classList.toggle('error', error);
  };
  const show = id => $(id).classList.add('open');
  const hide = id => $(id).classList.remove('open');
  const safeFileName = value => (value || 'tetamu').normalize('NFKD').replace(/[^a-z0-9_-]/gi, '_').slice(0, 32);
  const dateText = value => new Date(value).toLocaleString('ms-MY', { dateStyle: 'medium', timeStyle: 'short' });
  const saveBlob = (blob, name) => {
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  const setBusy = value => {
    state.busy = value;
    ['cameraButton','galleryButton','submitUpload','loginButton'].forEach(id => { if ($(id)) $(id).disabled = value; });
    $('uploadProgress').hidden = !value;
  };
  const configReady = () => window.firebase && typeof FIREBASE_CONFIG === 'object'
    && FIREBASE_CONFIG.apiKey && !FIREBASE_CONFIG.apiKey.startsWith('MASUKKAN_')
    && FIREBASE_CONFIG.projectId && !FIREBASE_CONFIG.projectId.startsWith('MASUKKAN_')
    && OWNER_EMAIL && !OWNER_EMAIL.startsWith('MASUKKAN_');

  function setView(owner) {
    $('guestView').hidden = owner;
    $('ownerView').hidden = !owner;
    $('ownerAccess').hidden = owner;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resizeImage(file, maxSide, quality, asBlob = false) {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file); const image = new Image();
      image.onload = () => {
        const ratio = Math.min(1, maxSide / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * ratio));
        canvas.height = Math.max(1, Math.round(image.height * ratio));
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(objectUrl);
        if (asBlob) canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Gagal memproses gambar.')), 'image/jpeg', quality);
        else resolve(canvas.toDataURL('image/jpeg', quality));
      };
      image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('Fail gambar tidak dapat dibaca.')); };
      image.src = objectUrl;
    });
  }

  async function chooseImage(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setStatus('guestStatus', 'Sila pilih fail gambar yang sah.', true);
    if (file.size > MAX_FILE) return setStatus('guestStatus', 'Saiz gambar melebihi had 15 MB.', true);
    try {
      state.file = file;
      $('previewImage').src = await resizeImage(file, 1200, 0.8);
      $('guestName').value = '';
      $('guestWish').value = '';
      setStatus('previewStatus', '');
      show('previewModal');
    } catch (error) {
      console.error(error); setStatus('guestStatus', 'Gambar tidak dapat dibuka. Cuba gambar yang lain.', true);
    }
  }

  $('cameraButton').addEventListener('click', () => $('cameraInput').click());
  $('galleryButton').addEventListener('click', () => $('galleryInput').click());
  $('cameraInput').addEventListener('change', event => { chooseImage(event.target.files[0]); event.target.value = ''; });
  $('galleryInput').addEventListener('change', event => { chooseImage(event.target.files[0]); event.target.value = ''; });
  const cancelPreview = () => { hide('previewModal'); state.file = null; };
  $('closePreview').addEventListener('click', cancelPreview);
  $('cancelUpload').addEventListener('click', cancelPreview);

  $('submitUpload').addEventListener('click', async () => {
    if (state.busy || !state.file) return;
    if (!state.db || !state.storage) return setStatus('previewStatus', 'Sambungan Firebase belum disediakan. Sila hubungi pemilik majlis.', true);
    const name = $('guestName').value.trim().slice(0, 40) || 'Tetamu';
    const wish = $('guestWish').value.trim().slice(0, 200);
    setBusy(true); setStatus('previewStatus', 'Sedang menghantar gambar dan ucapan…');
    let uploadedPath = null;
    try {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      uploadedPath = `photos/${id}.jpg`;
      const fullImage = await resizeImage(state.file, 1800, 0.84, true);
      if (fullImage.size > MAX_STORAGE) throw new Error('Saiz gambar selepas pemprosesan masih melebihi 8 MB.');
      const thumbnail = await resizeImage(state.file, 320, 0.52);
      if (thumbnail.length > 59000) throw new Error('Pratonton gambar terlalu besar. Sila pilih gambar yang lain.');
      await state.storage.ref(uploadedPath).put(fullImage, { contentType: 'image/jpeg', customMetadata: { source: 'guest-upload' } });
      await state.db.collection('photos').doc(id).set({ name, cap: wish, ts: Date.now(), thumb: thumbnail, path: uploadedPath });
      state.file = null; hide('previewModal'); $('guestPanel').hidden = true; $('thankYou').hidden = false;
      setStatus('guestStatus', '');
    } catch (error) {
      console.error('Upload error:', error);
      if (uploadedPath) await state.storage.ref(uploadedPath).delete().catch(() => {});
      setStatus('previewStatus', error.code === 'storage/unauthorized'
        ? 'Firebase Storage menolak muat naik. Semak Storage Rules.'
        : (error.message || 'Penghantaran gagal. Sila cuba sekali lagi.'), true);
    } finally { setBusy(false); }
  });

  $('sendAnother').addEventListener('click', () => { $('thankYou').hidden = true; $('guestPanel').hidden = false; setStatus('guestStatus', ''); });

  async function getDownloadUrl(photo) {
    if (!urlCache.has(photo.path)) urlCache.set(photo.path, state.storage.ref(photo.path).getDownloadURL());
    return urlCache.get(photo.path);
  }
  async function getImageBlob(photo) {
    const response = await fetch(await getDownloadUrl(photo));
    if (!response.ok) throw new Error('Tidak dapat memuat turun gambar.');
    return response.blob();
  }

  function renderGallery() {
    const grid = $('galleryGrid'); grid.replaceChildren();
    $('photoCount').textContent = `${state.photos.length} gambar dan ucapan diterima`;
    $('emptyState').hidden = state.photos.length !== 0;
    state.photos.forEach(photo => {
      const card = document.createElement('article'); card.className = 'gallery-item';
      const image = document.createElement('img'); image.src = photo.thumb; image.alt = `Kiriman daripada ${photo.name || 'Tetamu'}`; image.loading = 'lazy';
      const name = document.createElement('strong'); name.textContent = photo.name || 'Tetamu';
      const wish = document.createElement('p'); wish.textContent = photo.cap || '(Tiada ucapan)';
      const date = document.createElement('small'); date.textContent = dateText(photo.ts);
      card.append(image, name, wish, date);
      card.addEventListener('click', () => openDetail(photo));
      grid.appendChild(card);
    });
  }

  async function openDetail(photo) {
    state.selected = photo;
    $('detailImage').src = photo.thumb;
    $('detailName').textContent = photo.name || 'Tetamu';
    $('detailTime').textContent = dateText(photo.ts);
    $('detailWish').textContent = photo.cap || '(Tiada ucapan)';
    show('detailModal');
    try { $('detailImage').src = await getDownloadUrl(photo); }
    catch (error) { console.warn(error); setStatus('ownerStatus', 'Gambar asal tidak dapat dimuatkan. Semak Storage Rules.', true); }
  }
  $('closeDetail').addEventListener('click', () => hide('detailModal'));
  $('savePhoto').addEventListener('click', async () => {
    if (!state.selected) return;
    try { saveBlob(await getImageBlob(state.selected), `haiqal-farhanah-${safeFileName(state.selected.name)}-${state.selected.ts}.jpg`); }
    catch (error) { setStatus('ownerStatus', 'Gagal menyimpan gambar. Semak sambungan dan Storage Rules.', true); }
  });
  $('deletePhoto').addEventListener('click', async () => {
    const photo = state.selected;
    if (!photo || !window.confirm('Padam gambar dan ucapan ini secara kekal?')) return;
    try {
      await state.db.collection('photos').doc(photo.id).delete();
      await state.storage.ref(photo.path).delete().catch(error => console.warn('Fail Storage mungkin telah tiada:', error));
      urlCache.delete(photo.path); hide('detailModal'); setStatus('ownerStatus', 'Kiriman telah dipadam.');
    } catch (error) { console.error(error); setStatus('ownerStatus', 'Tidak berjaya memadam kiriman. Semak akses pemilik.', true); }
  });

  function wishesText() {
    return 'UCAPAN TETAMU — HAIQAL & FARHANAH\n\n' + state.photos.map((p, i) =>
      `${i + 1}. ${p.name || 'Tetamu'} (${dateText(p.ts)})\n${p.cap || '(Tiada ucapan)'}`
    ).join('\n\n');
  }
  $('downloadWishes').addEventListener('click', () => saveBlob(new Blob([wishesText()], { type: 'text/plain;charset=utf-8' }), 'ucapan-tetamu-haiqal-farhanah.txt'));
  $('downloadZip').addEventListener('click', async () => {
    if (!state.photos.length) return setStatus('ownerStatus', 'Belum ada gambar untuk dimuat turun.', true);
    if (!window.JSZip) return setStatus('ownerStatus', 'Pustaka ZIP tidak dapat dimuatkan. Semak sambungan internet.', true);
    $('downloadZip').disabled = true;
    const zip = new JSZip(); zip.file('ucapan-tetamu.txt', wishesText());
    try {
      for (let i = 0; i < state.photos.length; i++) {
        const photo = state.photos[i];
        setStatus('ownerStatus', `Menyediakan ZIP: ${i + 1} daripada ${state.photos.length} gambar…`);
        zip.file(`${String(i + 1).padStart(3, '0')}-${safeFileName(photo.name)}.jpg`, await getImageBlob(photo));
      }
      saveBlob(await zip.generateAsync({ type: 'blob' }), 'galeri-haiqal-farhanah.zip');
      setStatus('ownerStatus', 'Fail ZIP berjaya disediakan.');
    } catch (error) {
      console.error(error); setStatus('ownerStatus', 'Muat turun ZIP gagal. Semak Storage Rules dan konfigurasi CORS.', true);
    } finally { $('downloadZip').disabled = false; }
  });

  function openLogin() {
    setStatus('loginError', ''); $('ownerPassword').value = ''; show('loginModal');
    setTimeout(() => $('ownerPassword').focus(), 80);
  }
  $('ownerAccess').addEventListener('click', event => { event.preventDefault(); openLogin(); });
  $('closeLogin').addEventListener('click', () => hide('loginModal'));
  async function login() {
    if (!state.auth) return setStatus('loginError', 'Firebase belum disambungkan. Lengkapkan firebase-config.js.', true);
    const password = $('ownerPassword').value;
    if (!password) return setStatus('loginError', 'Sila masukkan kata laluan.', true);
    $('loginButton').disabled = true;
    try {
      await state.auth.signInWithEmailAndPassword(OWNER_EMAIL, password);
      hide('loginModal');
    } catch (error) {
      console.error('Login error:', error);
      setStatus('loginError', error.code === 'auth/too-many-requests'
        ? 'Terlalu banyak percubaan. Cuba semula kemudian.'
        : 'Kata laluan tidak tepat atau akaun pemilik belum didaftarkan.', true);
    } finally { $('loginButton').disabled = false; }
  }
  $('loginButton').addEventListener('click', login);
  $('ownerPassword').addEventListener('keydown', event => { if (event.key === 'Enter') login(); });
  $('logoutButton').addEventListener('click', () => state.auth && state.auth.signOut());

  function initFirebase() {
    if (!configReady()) {
      setStatus('guestStatus', 'Laman telah dimuatkan tetapi Firebase belum disambungkan. Pemilik perlu melengkapkan firebase-config.js.', true);
      return;
    }
    try {
      if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
      state.auth = firebase.auth(); state.db = firebase.firestore(); state.storage = firebase.storage();
      state.auth.onAuthStateChanged(user => {
        if (state.unsubscribe) { state.unsubscribe(); state.unsubscribe = null; }
        if (user && user.email && user.email.toLowerCase() === OWNER_EMAIL.toLowerCase()) {
          setView(true); setStatus('ownerStatus', 'Sedang menyegerakkan galeri…');
          state.unsubscribe = state.db.collection('photos').orderBy('ts', 'desc').onSnapshot(snapshot => {
            state.photos = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
            renderGallery(); setStatus('ownerStatus', 'Galeri dikemas kini secara langsung.');
          }, error => {
            console.error(error); setStatus('ownerStatus', 'Tidak dapat membaca galeri. Semak Firestore Rules dan UID pemilik.', true);
          });
        } else {
          if (user) state.auth.signOut();
          state.photos = []; setView(false);
        }
      });
      if (location.hash === '#pemilik') openLogin();
    } catch (error) {
      console.error(error); setStatus('guestStatus', 'Ralat konfigurasi Firebase. Semak firebase-config.js.', true);
    }
  }

  // Tutup modal apabila pengguna menekan kawasan latar.
  ['previewModal', 'loginModal', 'detailModal'].forEach(id => $(id).addEventListener('click', event => {
    if (event.target.id === id) hide(id);
  }));
  initFirebase();
})();
