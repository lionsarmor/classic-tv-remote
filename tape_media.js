// Fetch on the viewer's device. The paired box receives video bytes and never follows a remote URL.
const tapeSizeLimit = 80 * 1024 * 1024;
async function readTape(file, address) {
  if (file) {
    if (!file.size || file.size > tapeSizeLimit) throw Error('Choose a tape between 1 byte and 80 MiB');
    return {file, name:file.name};
  }
  if (!address) throw Error('Choose a tape or paste a direct MP4 or WebM link');
  const url = new URL(address, location.origin);
  if (url.protocol !== 'https:' && url.origin !== location.origin) throw Error('Use a direct HTTPS video link');
  const response = await fetch(url, {credentials:'omit',referrerPolicy:'no-referrer'});
  if (!response.ok) throw Error('Cannot download that video');
  const reader = response.body.getReader();
  const parts = [];
  let size = 0;
  try {
    if (Number(response.headers.get('Content-Length')) > tapeSizeLimit) throw Error('Tape exceeds 80 MiB');
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > tapeSizeLimit) throw Error('Tape exceeds 80 MiB');
      parts.push(value);
    }
  } finally { await reader.cancel(); }
  if (!size) throw Error('Video is empty');
  return {file:new Blob(parts), name:decodeURIComponent(url.pathname.split('/').pop()) || 'Tape'};
}
