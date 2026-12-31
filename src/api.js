export class AuthError extends Error {}
export async function api(path, body) {
  let r;
  try {
    r = await fetch(body === undefined ? path + (path.includes('?') ? '&' : '?') + '_=' + Date.now() : path, {
      cache: 'no-store', credentials: 'same-origin', method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) { throw new Error('Cannot reach the server'); }
  let j = {}; try { j = await r.json(); } catch (e) { /* empty */ }
  if (r.status === 401 && j.error === 'login') throw new AuthError('login');
  if (j.error) throw new Error(j.error);
  return j;
}
