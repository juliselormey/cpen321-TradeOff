import type { Express } from 'express';
import request from 'supertest';

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** Dispatch only the HTTP methods used by the API test cases. */
export function requestByMethod(app: Express, method: HttpMethod, path: string) {
  const client = request(app);
  switch (method) {
    case 'get': return client.get(path);
    case 'post': return client.post(path);
    case 'put': return client.put(path);
    case 'patch': return client.patch(path);
    case 'delete': return client.delete(path);
    default: throw new Error('Unsupported test HTTP method');
  }
}
