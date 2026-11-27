'use strict';
// The box publishes only its HTTPS address. Pairing and commands go straight to it.
let boxEndpoint;
async function discoverBox() {
  if (/^[a-z0-9-]+\.trycloudflare\.com$/.test(location.hostname)) return location.origin;
  const url = 'https://raw.githubusercontent.com/lionsarmor/classic-tv-remote/box/receiver.json';
  const response = await fetch(url + '?t=' + Math.floor(Date.now()/30000), {cache:'no-store', signal:AbortSignal.timeout(8000)});
  if (!response.ok) throw Error('Box address unavailable');
  const {endpoint} = await response.json();
  if (!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(endpoint)) throw Error('Unknown box address');
  return endpoint;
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
