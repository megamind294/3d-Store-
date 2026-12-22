export function requestIsCrossSite(request: Request): boolean {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return true;
  const origin = request.headers.get('origin');
  return Boolean(origin && origin !== new URL(request.url).origin);
}
