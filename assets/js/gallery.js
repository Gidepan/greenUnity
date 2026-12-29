import { galleryConfig } from './gallery-config.js';

const bucketName = 'gallery-media';
const maxFileSize = 50 * 1024 * 1024;
const allowedTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm'
]);
const extensionByType = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm'
};
const galleryGrid = document.querySelector('#gallery-grid');
const galleryStatus = document.querySelector('#gallery-status');
const authStatus = document.querySelector('#gallery-auth-status');
const loginForm = document.querySelector('#gallery-login-form');
const adminPanel = document.querySelector('#gallery-admin-panel');
const uploadForm = document.querySelector('#gallery-upload-form');
const signOutButton = document.querySelector('#gallery-sign-out');
const translate = (text) => typeof window.foundationTranslate === 'function'
  ? window.foundationTranslate(text)
  : text;

let supabase;
let currentUser = null;
let mediaEntries = [];
let galleryConfigured = false;
let galleryLoadFailed = false;
let currentGalleryMessage = 'Loading gallery...';
let currentAuthMessage = '';

function setGalleryStatus(message, tone = 'info') {
  currentGalleryMessage = message;
  galleryStatus.textContent = translate(message);
  galleryStatus.dataset.galleryTone = tone;
}

function setAuthStatus(message, tone = 'info') {
  currentAuthMessage = message;
  authStatus.textContent = translate(message);
  authStatus.dataset.galleryTone = tone;
}

function renderGallery() {
  galleryGrid.replaceChildren();

  if (mediaEntries.length === 0) {
    if (galleryLoadFailed) return;
    const emptyMessage = document.createElement('p');
    emptyMessage.className = 'gallery-empty';
    emptyMessage.textContent = translate('No photos or videos have been added yet.');
    galleryGrid.append(emptyMessage);
    return;
  }

  for (const item of mediaEntries) {
    const card = document.createElement('article');
    card.className = 'gallery-card';
    const publicUrl = supabase.storage.from(bucketName).getPublicUrl(item.object_path).data.publicUrl;
    const media = document.createElement(item.media_type === 'video' ? 'video' : 'img');

    media.src = publicUrl;
    if (item.media_type === 'video') {
      media.controls = true;
      media.preload = 'metadata';
      media.setAttribute('aria-label', item.title);
    } else {
      media.alt = item.title;
      media.loading = 'lazy';
    }

    const heading = document.createElement('h3');
    heading.textContent = item.title;
    card.append(media, heading);

    if (item.caption) {
      const caption = document.createElement('p');
      caption.textContent = item.caption;
      card.append(caption);
    }

    if (currentUser) {
      const removeButton = document.createElement('button');
      removeButton.className = 'button button-quiet';
      removeButton.type = 'button';
      removeButton.textContent = translate('Remove');
      removeButton.setAttribute('aria-label', `${translate('Remove')} ${item.title}`);
      removeButton.addEventListener('click', () => removeMedia(item));
      card.append(removeButton);
    }

    galleryGrid.append(card);
  }
}

async function loadGallery() {
  setGalleryStatus('Loading gallery...');

  try {
    const { data, error } = await supabase
      .from('gallery_media')
      .select('id, object_path, media_type, title, caption, created_at')
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);

    galleryLoadFailed = false;
    mediaEntries = data;
    renderGallery();
    setGalleryStatus(data.length === 0 ? 'No photos or videos have been added yet.' : 'Gallery loaded.');
    return true;
  } catch (error) {
    galleryLoadFailed = true;
    mediaEntries = [];
    renderGallery();
    setGalleryStatus(`Gallery could not be loaded: ${error.message}`, 'error');
    return false;
  }
}

function showSignedOut() {
  currentUser = null;
  loginForm.hidden = false;
  adminPanel.hidden = true;
  renderGallery();
}

async function verifyAdmin(user) {
  const { data, error } = await supabase
    .from('gallery_admins')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    showSignedOut();
    throw new Error(`Could not verify gallery administrator access: ${error.message}`);
  }

  if (!data) {
    const { error: signOutError } = await supabase.auth.signOut();
    showSignedOut();
    if (signOutError) {
      throw new Error(`This account is not permitted to manage the gallery. Sign-out also failed: ${signOutError.message}`);
    }
    throw new Error('This account is not permitted to manage the gallery.');
  }

  currentUser = user;
  loginForm.hidden = true;
  adminPanel.hidden = false;
  renderGallery();
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submitButton = loginForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  setAuthStatus('Signing in...');

  try {
    const formData = new FormData(loginForm);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: formData.get('email').trim(),
      password: formData.get('password')
    });

    if (error) throw new Error(error.message);
    await verifyAdmin(data.user);
    setAuthStatus('Signed in. You can upload photos and videos.', 'success');
    await loadGallery();
    loginForm.reset();
  } catch (error) {
    setAuthStatus(error.message, 'error');
  } finally {
    submitButton.disabled = false;
  }
});

signOutButton.addEventListener('click', async () => {
  signOutButton.disabled = true;
  setAuthStatus('Signing out...');

  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
    showSignedOut();
    setAuthStatus('Signed out.', 'success');
  } catch (error) {
    setAuthStatus(`Could not sign out: ${error.message}`, 'error');
  } finally {
    signOutButton.disabled = false;
  }
});

uploadForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!currentUser) {
    setAuthStatus('Sign in with an administrator account to upload.', 'error');
    return;
  }

  const formData = new FormData(uploadForm);
  const title = formData.get('title').trim();
  const caption = formData.get('caption').trim();
  const file = formData.get('file');

  if (!(file instanceof File) || file.size === 0) {
    setAuthStatus('Choose an image or video to upload.', 'error');
    return;
  }
  if (!allowedTypes.has(file.type)) {
    setAuthStatus('Choose a JPG, PNG, WebP, GIF, MP4, or WebM file.', 'error');
    return;
  }
  if (file.size > maxFileSize) {
    setAuthStatus('Files must be 50 MB or smaller.', 'error');
    return;
  }

  const submitButton = uploadForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  setAuthStatus('Uploading...');
  const objectPath = `${currentUser.id}/${crypto.randomUUID()}.${extensionByType[file.type]}`;
  let uploaded = false;

  try {
    const { error: uploadError } = await supabase.storage
      .from(bucketName)
      .upload(objectPath, file, { contentType: file.type, cacheControl: '3600', upsert: false });

    if (uploadError) throw new Error(uploadError.message);
    uploaded = true;

    const { error: metadataError } = await supabase.from('gallery_media').insert({
      created_by: currentUser.id,
      object_path: objectPath,
      media_type: file.type.startsWith('video/') ? 'video' : 'image',
      title,
      caption
    });

    if (metadataError) {
      const { error: cleanupError } = await supabase.storage.from(bucketName).remove([objectPath]);
      if (cleanupError) {
        throw new Error(`Could not save gallery details: ${metadataError.message}. The file remains in storage and may need manual cleanup: ${cleanupError.message}`);
      }
      uploaded = false;
      throw new Error(`Could not save gallery details: ${metadataError.message}`);
    }

    uploaded = false;
    uploadForm.reset();
    setAuthStatus('Upload complete.', 'success');
    await loadGallery();
  } catch (error) {
    if (uploaded) {
      setAuthStatus(`Upload failed after the file was stored. The file may need manual cleanup: ${error.message}`, 'error');
    } else {
      setAuthStatus(`Upload failed: ${error.message}`, 'error');
    }
  } finally {
    submitButton.disabled = false;
  }
});

async function removeMedia(item) {
  if (!window.confirm(translate('Remove this photo or video?'))) return;

  try {
    setAuthStatus('Removing media...');
    const { error: metadataError } = await supabase.from('gallery_media').delete().eq('id', item.id);
    if (metadataError) throw new Error(`Could not remove gallery entry: ${metadataError.message}`);

    const { error: storageError } = await supabase.storage.from(bucketName).remove([item.object_path]);
    if (storageError) {
      await loadGallery();
      setAuthStatus(`Gallery entry removed, but the media file could not be deleted: ${storageError.message}`, 'error');
      return;
    }

    await loadGallery();
    setAuthStatus('Media removed.', 'success');
  } catch (error) {
    setAuthStatus(error.message, 'error');
  }
}

window.addEventListener('foundation-language-change', () => {
  setGalleryStatus(currentGalleryMessage);
  setAuthStatus(currentAuthMessage);
  if (galleryConfigured) renderGallery();
});

async function initializeGallery() {
  if (!galleryConfig.supabaseUrl || !galleryConfig.supabaseAnonKey) {
    setGalleryStatus('Gallery setup is incomplete. Gallery content cannot be loaded until the site administrator configures Supabase.', 'error');
    setAuthStatus('Admin sign-in is unavailable until Supabase is configured.', 'error');
    return;
  }

  try {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    supabase = createClient(galleryConfig.supabaseUrl, galleryConfig.supabaseAnonKey);
    galleryConfigured = true;
  } catch (error) {
    setGalleryStatus(`Unable to initialize the gallery service: ${error.message}`, 'error');
    setAuthStatus('Admin sign-in is unavailable because the gallery service failed to initialize.', 'error');
    return;
  }

  loginForm.hidden = false;
  setAuthStatus('Sign in with an administrator account to upload.');
  await loadGallery();

  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error(error.message);
    if (!data.session) return;
    await verifyAdmin(data.session.user);
  } catch (error) {
    setAuthStatus(`Could not restore administrator session: ${error.message}`, 'error');
  }
}

initializeGallery();
