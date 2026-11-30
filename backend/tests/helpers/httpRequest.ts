import type { Express } from 'express';
import request from 'supertest';

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** Dispatch only the HTTP methods used by the API test cases. */
export function requestByMethod(app: Express, method: HttpMethod, path: string): request.Test {
  switch (method) {
    case 'get':
    case 'post':
    case 'put':
    case 'patch':
    case 'delete': return new request.Test(app, method, path);
    default: throw new Error('Unsupported test HTTP method');
  }
}
