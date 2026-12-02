'use strict';
// The box publishes only its HTTPS address. Pairing and commands go straight to it.
let boxEndpoint;
const boxOrigin = /^https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com$/;
async function discoverBox() {
  if (boxOrigin.test(location.origin)) return location.origin;
  const stamp = Math.floor(Date.now()/30000);
  // The raw branch can lag a successful tunnel rotation by several minutes.
  // Read the branch head via the API first, retaining the raw path for rate limits.
  const manifests = [
    ['https://api.github.com/repos/lionsarmor/classic-tv-remote/contents/receiver.json?ref=box&t='+stamp,
      'application/vnd.github.raw+json'],
    ['https://raw.githubusercontent.com/lionsarmor/classic-tv-remote/box/receiver.json?t='+stamp,
      'application/json']
  ];
  for (const [url, accept] of manifests) {
    try {
      const response = await fetch(url, {cache:'no-store', credentials:'omit',
        headers:{Accept:accept}, signal:AbortSignal.timeout(5000)});
      if (!response.ok) continue;
      const {endpoint} = await response.json();
      if (boxOrigin.test(endpoint)) return endpoint;
    } catch { /* Try the other manifest source. */ }
  }
  throw Error('Box address unavailable');
}
window.boxRequest = async (path, options = {}) => {
  const token = localStorage.getItem('roddy-box-session');
  const headers = new Headers(options.headers);
  if (token && path !== '/pair') headers.set('Authorization', 'Bearer ' + token);
  try {
    boxEndpoint ||= discoverBox();
    const url = await boxEndpoint;
    const reply = await fetch(url + path, {...options, headers, credentials:'omit', redirect:'error'});
    if (reply.status >= 500 || reply.status === 421) boxEndpoint = undefined;
    return reply;
  } catch (error) {
    boxEndpoint = undefined;
    throw error;
  }
};
