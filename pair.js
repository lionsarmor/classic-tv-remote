'use strict';
const form = document.querySelector('form');
const code = form.elements.code;
const statusLine = document.querySelector('#message');
const prefill = location.hash.slice(1);
if (/^[0-9]{6}$/.test(prefill)) code.value = prefill;
if (location.hash) history.replaceState(null, '', location.pathname);
if (!prefill && localStorage.getItem('roddy-box-session')) location.replace('remote.html');
code.oninput = () => {code.value = code.value.replace(/\D/g, '').slice(0, 6); statusLine.textContent = '';};
form.onsubmit = async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  statusLine.textContent = 'Linking to your box…';
  try {
    const response = await boxRequest('/pair', {method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({code:code.value}), signal:AbortSignal.timeout(10000)});
    if (response.ok) {
      const data = await response.json();
      if (!/^[A-Za-z0-9_-]{43}$/.test(data.token)) throw Error();
      localStorage.setItem('roddy-box-session', data.token);
      location.replace('remote.html'); return;
    }
    statusLine.textContent = response.status === 403 ? 'That code is no longer valid. Get a fresh one from the desktop remote.' : 'Couldn’t pair. Try again.';
  } catch {statusLine.textContent = 'Can’t reach the box. Try again in a moment.';}
  button.disabled = false;
};
form.querySelector('button').disabled = false;
